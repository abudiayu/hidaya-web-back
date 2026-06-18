const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const pool   = require('../db/connection');
require('dotenv').config();

const generateToken = (user) =>
  jwt.sign(
    {
      id:        user.id,
      login_id:  user.login_id,
      email:     user.email,
      role:      user.role,
      full_name: user.full_name,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

// ── POST /api/auth/login ──────────────────────────────────────────────────────
const login = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: errors.array()[0].msg });
  }

  const { login_id, password, role } = req.body;

  if (!login_id || !password) {
    return res.status(400).json({ success: false, message: 'login_id and password are required.' });
  }

  try {
    // 1. Find user by login_id
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE login_id = ?',
      [String(login_id).trim()]
    );

    if (rows.length === 0) {
      console.log(`[Login] ❌ login_id not found: "${login_id}"`);
      return res.status(401).json({ success: false, message: 'Invalid ID or password.' });
    }

    const user = rows[0];
    console.log(`[Login] 👤 Found user: ${user.login_id} (role: ${user.role})`);

    // 2. Optional role check — if frontend sends a role, verify it matches
    if (role && user.role !== role) {
      console.log(`[Login] ❌ Role mismatch: DB="${user.role}", requested="${role}"`);
      return res.status(401).json({
        success: false,
        message: `This ID belongs to a ${user.role} account, not ${role}.`,
      });
    }

    // 3. Compare password against bcrypt hash
    const isMatch = await bcrypt.compare(String(password), user.password);
    console.log(`[Login] 🔑 Password match: ${isMatch}`);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid ID or password.' });
    }

    // 4. Fetch linked profile data (teacher / assistant)
    let profileData = {};

    if (user.role === 'teacher') {
      const [tp] = await pool.query(
        `SELECT t.*,
           GROUP_CONCAT(tc.class_name ORDER BY tc.class_name SEPARATOR ',') AS classes_raw
         FROM teachers t
         LEFT JOIN teacher_classes tc ON tc.teacher_id = t.id
         WHERE t.user_id = ?
         GROUP BY t.id`,
        [user.id]
      );
      if (tp.length > 0) {
        profileData = { ...tp[0], classes: tp[0].classes_raw ? tp[0].classes_raw.split(',') : [] };
        delete profileData.classes_raw;
      }
    } else if (user.role === 'assistant') {
      const [ap] = await pool.query(
        `SELECT a.*,
           GROUP_CONCAT(ar.responsibility ORDER BY ar.responsibility SEPARATOR ',') AS resp_raw
         FROM assistants a
         LEFT JOIN assistant_responsibilities ar ON ar.assistant_id = a.id
         WHERE a.user_id = ?
         GROUP BY a.id`,
        [user.id]
      );
      if (ap.length > 0) {
        profileData = {
          ...ap[0],
          responsibilities: ap[0].resp_raw ? ap[0].resp_raw.split(',') : [],
        };
        delete profileData.resp_raw;
      }
    }

    // 5. Issue JWT
    const token = generateToken(user);
    const { password: _pw, ...safeUser } = user;

    console.log(`[Login] ✅ Success for ${user.login_id}`);
    return res.status(200).json({
      success: true,
      data: { user: { ...safeUser, profile: profileData }, token },
    });

  } catch (err) {
    console.error('[Login] 💥 Server error:', err);
    return res.status(500).json({ success: false, message: 'Server error during login.' });
  }
};

// ── POST /api/auth/register ───────────────────────────────────────────────────
const register = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: errors.array()[0].msg });
  }

  const { login_id, full_name, email, password, role } = req.body;

  try {
    const [existId] = await pool.query('SELECT id FROM users WHERE login_id = ?', [login_id]);
    if (existId.length > 0) {
      return res.status(409).json({ success: false, message: 'Login ID already taken.' });
    }
    if (email) {
      const [existEmail] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
      if (existEmail.length > 0) {
        return res.status(409).json({ success: false, message: 'Email already registered.' });
      }
    }

    const hashed      = await bcrypt.hash(password, 10);
    const allowedRoles = ['owner','manager','assistant','teacher'];
    const userRole    = allowedRoles.includes(role) ? role : 'teacher';

    const [result] = await pool.query(
      'INSERT INTO users (login_id, full_name, email, password, role) VALUES (?, ?, ?, ?, ?)',
      [login_id, full_name, email || null, hashed, userRole]
    );

    const [newUser] = await pool.query(
      'SELECT id, login_id, full_name, email, role, created_at FROM users WHERE id = ?',
      [result.insertId]
    );

    const token = generateToken(newUser[0]);
    return res.status(201).json({ success: true, data: { user: newUser[0], token } });

  } catch (err) {
    console.error('[Register] error:', err);
    return res.status(500).json({ success: false, message: 'Server error during registration.' });
  }
};

// ── GET /api/auth/me ──────────────────────────────────────────────────────────
const getMe = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, login_id, full_name, email, role, income, avatar_url, created_at, updated_at FROM users WHERE id = ?',
      [req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    return res.status(200).json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('[GetMe] error:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── PUT /api/auth/change-password ─────────────────────────────────────────────
const changePassword = async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) {
    return res.status(400).json({ success: false, message: 'current_password and new_password are required.' });
  }
  if (new_password.length < 6) {
    return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
  }
  try {
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    const isMatch = await bcrypt.compare(current_password, rows[0].password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    }
    const hashed = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashed, req.user.id]);
    return res.status(200).json({ success: true, data: { message: 'Password updated successfully.' } });
  } catch (err) {
    console.error('[ChangePassword] error:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { login, register, getMe, changePassword };
