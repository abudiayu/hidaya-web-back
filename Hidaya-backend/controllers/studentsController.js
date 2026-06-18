const pool = require('../db/connection');

// GET /api/students
const getAllStudents = async (req, res) => {
  try {
    const [students] = await pool.query(
      'SELECT * FROM students ORDER BY grade, full_name'
    );
    return res.status(200).json({ success: true, data: students });
  } catch (err) {
    console.error('GetAllStudents:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/students/:id
const getStudentById = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM students WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Student not found.' });

    // Attach subject results
    const [results] = await pool.query(
      `SELECT sr.*, s.name AS subject_name
       FROM student_results sr
       JOIN subjects s ON s.id = sr.subject_id
       WHERE sr.student_id = ?
       ORDER BY s.name, sr.semester`,
      [req.params.id]
    );

    return res.status(200).json({ success: true, data: { ...rows[0], results } });
  } catch (err) {
    console.error('GetStudentById:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/students
const createStudent = async (req, res) => {
  const { student_code, full_name, full_name_am, grade, age, gender, phone, email, avatar_url, status } = req.body;
  if (!student_code || !full_name || !grade) {
    return res.status(400).json({ success: false, message: 'student_code, full_name, and grade are required.' });
  }
  try {
    const [exists] = await pool.query('SELECT id FROM students WHERE student_code = ?', [student_code]);
    if (exists.length) return res.status(409).json({ success: false, message: 'Student code already exists.' });

    const [result] = await pool.query(
      `INSERT INTO students (student_code,full_name,full_name_am,grade,age,gender,phone,email,avatar_url,status)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [student_code, full_name, full_name_am || null, grade, age || null, gender || null,
       phone || null, email || null, avatar_url || null, status || 'Active']
    );
    const [newStudent] = await pool.query('SELECT * FROM students WHERE id = ?', [result.insertId]);
    return res.status(201).json({ success: true, data: newStudent[0] });
  } catch (err) {
    console.error('CreateStudent:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// PUT /api/students/:id
const updateStudent = async (req, res) => {
  const { full_name, full_name_am, grade, age, gender, phone, email, avatar_url, status } = req.body;
  try {
    const [exists] = await pool.query('SELECT id FROM students WHERE id = ?', [req.params.id]);
    if (!exists.length) return res.status(404).json({ success: false, message: 'Student not found.' });

    await pool.query(
      `UPDATE students SET
        full_name    = COALESCE(?, full_name),
        full_name_am = COALESCE(?, full_name_am),
        grade        = COALESCE(?, grade),
        age          = COALESCE(?, age),
        gender       = COALESCE(?, gender),
        phone        = COALESCE(?, phone),
        email        = COALESCE(?, email),
        avatar_url   = COALESCE(?, avatar_url),
        status       = COALESCE(?, status)
       WHERE id = ?`,
      [full_name||null, full_name_am||null, grade||null, age||null, gender||null,
       phone||null, email||null, avatar_url||null, status||null, req.params.id]
    );
    const [updated] = await pool.query('SELECT * FROM students WHERE id = ?', [req.params.id]);
    return res.status(200).json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('UpdateStudent:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// DELETE /api/students/:id
const deleteStudent = async (req, res) => {
  try {
    const [exists] = await pool.query('SELECT id FROM students WHERE id = ?', [req.params.id]);
    if (!exists.length) return res.status(404).json({ success: false, message: 'Student not found.' });
    await pool.query('DELETE FROM students WHERE id = ?', [req.params.id]);
    return res.status(200).json({ success: true, data: { message: 'Student deleted.' } });
  } catch (err) {
    console.error('DeleteStudent:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getAllStudents, getStudentById, createStudent, updateStudent, deleteStudent };
