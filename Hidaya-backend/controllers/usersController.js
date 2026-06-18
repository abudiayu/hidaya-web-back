const bcrypt = require('bcryptjs');
const pool = require('../db/connection');

// GET /api/users  — all users (manager/owner only)
const getAllUsers = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, login_id, full_name, email, role, income, avatar_url, created_at, updated_at FROM users ORDER BY role, full_name'
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetAllUsers:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/users/:id
const getUserById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, login_id, full_name, email, role, income, avatar_url, created_at, updated_at FROM users WHERE id = ?',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'User not found.' });
    return res.status(200).json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('GetUserById:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// PUT /api/users/:id  — update name, email, role, income
const updateUser = async (req, res) => {
  const { full_name, email, role, income, avatar_url } = req.body;
  try {
    const [exists] = await pool.query('SELECT id FROM users WHERE id = ?', [req.params.id]);
    if (!exists.length) return res.status(404).json({ success: false, message: 'User not found.' });

    if (email) {
      const [emailCheck] = await pool.query('SELECT id FROM users WHERE email = ? AND id != ?', [email, req.params.id]);
      if (emailCheck.length) return res.status(409).json({ success: false, message: 'Email already in use.' });
    }

    await pool.query(
      `UPDATE users SET
        full_name  = COALESCE(?, full_name),
        email      = COALESCE(?, email),
        role       = COALESCE(?, role),
        income     = COALESCE(?, income),
        avatar_url = COALESCE(?, avatar_url)
       WHERE id = ?`,
      [full_name||null, email||null, role||null, income??null, avatar_url||null, req.params.id]
    );
    const [updated] = await pool.query(
      'SELECT id, login_id, full_name, email, role, income, avatar_url, created_at, updated_at FROM users WHERE id = ?',
      [req.params.id]
    );
    return res.status(200).json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('UpdateUser:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// DELETE /api/users/:id
const deleteUser = async (req, res) => {
  try {
    // Prevent deleting yourself
    if (parseInt(req.params.id) === req.user.id) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own account.' });
    }
    const [exists] = await pool.query('SELECT id FROM users WHERE id = ?', [req.params.id]);
    if (!exists.length) return res.status(404).json({ success: false, message: 'User not found.' });

    await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    return res.status(200).json({ success: true, data: { message: 'User deleted.' } });
  } catch (err) {
    console.error('DeleteUser:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// PUT /api/users/:id/password  — manager resets any user's password
const updatePassword = async (req, res) => {
  const { password } = req.body;
  if (!password || password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
  }
  try {
    const [exists] = await pool.query('SELECT id FROM users WHERE id = ?', [req.params.id]);
    if (!exists.length) return res.status(404).json({ success: false, message: 'User not found.' });

    const hashed = await bcrypt.hash(password, 12);
    await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashed, req.params.id]);
    return res.status(200).json({ success: true, data: { message: 'Password updated.' } });
  } catch (err) {
    console.error('UpdatePassword:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getAllUsers, getUserById, updateUser, deleteUser, updatePassword };
