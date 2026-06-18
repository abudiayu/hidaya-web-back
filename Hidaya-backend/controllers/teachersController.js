const pool = require('../db/connection');

// GET /api/teachers
const getAllTeachers = async (req, res) => {
  try {
    const [teachers] = await pool.query(
      `SELECT t.*,
        GROUP_CONCAT(tc.class_name ORDER BY tc.class_name SEPARATOR ',') AS classes_raw
       FROM teachers t
       LEFT JOIN teacher_classes tc ON tc.teacher_id = t.id
       GROUP BY t.id
       ORDER BY t.full_name`
    );
    const result = teachers.map(t => ({
      ...t,
      classes: t.classes_raw ? t.classes_raw.split(',') : [],
      classes_raw: undefined,
    }));
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    console.error('GetAllTeachers:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/teachers/:id
const getTeacherById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT t.*,
        GROUP_CONCAT(tc.class_name ORDER BY tc.class_name SEPARATOR ',') AS classes_raw
       FROM teachers t
       LEFT JOIN teacher_classes tc ON tc.teacher_id = t.id
       WHERE t.id = ?
       GROUP BY t.id`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Teacher not found.' });

    const teacher = {
      ...rows[0],
      classes: rows[0].classes_raw ? rows[0].classes_raw.split(',') : [],
      classes_raw: undefined,
    };

    // Attendance stats
    const [attRows] = await pool.query(
      `SELECT 
        COUNT(*) AS total_days,
        SUM(status = 'Present') AS present_days
       FROM attendance
       WHERE entity_type = 'teacher' AND entity_id = ?`,
      [req.params.id]
    );
    const att = attRows[0];
    teacher.attendance_pct = att.total_days > 0
      ? Math.round((att.present_days / att.total_days) * 100) + '%'
      : '0%';

    // Tasks stats
    const [taskRows] = await pool.query(
      `SELECT 
        COUNT(*) AS total_tasks,
        SUM(status = 'completed') AS done_tasks
       FROM tasks
       WHERE assignee_type = 'teacher' AND assignee_id = ?`,
      [req.params.id]
    );
    const tsk = taskRows[0];
    teacher.tasks_completed_pct = tsk.total_tasks > 0
      ? Math.round((tsk.done_tasks / tsk.total_tasks) * 100) + '%'
      : '0%';

    return res.status(200).json({ success: true, data: teacher });
  } catch (err) {
    console.error('GetTeacherById:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/teachers
const createTeacher = async (req, res) => {
  const { teacher_code, full_name, subject, department, branch, age, gender,
          phone, email, experience, rating, status, avatar_url, current_topic, classes } = req.body;

  if (!teacher_code || !full_name || !subject) {
    return res.status(400).json({ success: false, message: 'teacher_code, full_name, subject required.' });
  }
  try {
    const [exists] = await pool.query('SELECT id FROM teachers WHERE teacher_code = ?', [teacher_code]);
    if (exists.length) return res.status(409).json({ success: false, message: 'Teacher code already exists.' });

    const [result] = await pool.query(
      `INSERT INTO teachers
        (teacher_code,full_name,subject,department,branch,age,gender,phone,email,experience,rating,status,avatar_url,current_topic)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [teacher_code, full_name, subject, department||null, branch||'Main Campus',
       age||null, gender||null, phone||null, email||null, experience||null,
       rating||0, status||'Active', avatar_url||null, current_topic||null]
    );
    const teacherId = result.insertId;

    if (Array.isArray(classes) && classes.length) {
      const classValues = classes.map(c => [teacherId, c]);
      await pool.query('INSERT INTO teacher_classes (teacher_id, class_name) VALUES ?', [classValues]);
    }

    const [newTeacher] = await pool.query('SELECT * FROM teachers WHERE id = ?', [teacherId]);
    return res.status(201).json({ success: true, data: newTeacher[0] });
  } catch (err) {
    console.error('CreateTeacher:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// PUT /api/teachers/:id
const updateTeacher = async (req, res) => {
  const { full_name, subject, department, branch, age, gender, phone, email,
          experience, rating, status, avatar_url, current_topic, classes } = req.body;
  try {
    const [exists] = await pool.query('SELECT id FROM teachers WHERE id = ?', [req.params.id]);
    if (!exists.length) return res.status(404).json({ success: false, message: 'Teacher not found.' });

    await pool.query(
      `UPDATE teachers SET
        full_name     = COALESCE(?, full_name),
        subject       = COALESCE(?, subject),
        department    = COALESCE(?, department),
        branch        = COALESCE(?, branch),
        age           = COALESCE(?, age),
        gender        = COALESCE(?, gender),
        phone         = COALESCE(?, phone),
        email         = COALESCE(?, email),
        experience    = COALESCE(?, experience),
        rating        = COALESCE(?, rating),
        status        = COALESCE(?, status),
        avatar_url    = COALESCE(?, avatar_url),
        current_topic = COALESCE(?, current_topic)
       WHERE id = ?`,
      [full_name||null, subject||null, department||null, branch||null,
       age||null, gender||null, phone||null, email||null, experience||null,
       rating||null, status||null, avatar_url||null, current_topic||null, req.params.id]
    );

    if (Array.isArray(classes)) {
      await pool.query('DELETE FROM teacher_classes WHERE teacher_id = ?', [req.params.id]);
      if (classes.length) {
        const classValues = classes.map(c => [req.params.id, c]);
        await pool.query('INSERT INTO teacher_classes (teacher_id, class_name) VALUES ?', [classValues]);
      }
    }

    const [updated] = await pool.query(
      `SELECT t.*, GROUP_CONCAT(tc.class_name SEPARATOR ',') AS classes_raw
       FROM teachers t LEFT JOIN teacher_classes tc ON tc.teacher_id = t.id
       WHERE t.id = ? GROUP BY t.id`,
      [req.params.id]
    );
    const teacher = { ...updated[0], classes: updated[0].classes_raw ? updated[0].classes_raw.split(',') : [] };
    delete teacher.classes_raw;
    return res.status(200).json({ success: true, data: teacher });
  } catch (err) {
    console.error('UpdateTeacher:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// DELETE /api/teachers/:id
const deleteTeacher = async (req, res) => {
  try {
    const [exists] = await pool.query('SELECT id FROM teachers WHERE id = ?', [req.params.id]);
    if (!exists.length) return res.status(404).json({ success: false, message: 'Teacher not found.' });
    await pool.query('DELETE FROM teachers WHERE id = ?', [req.params.id]);
    return res.status(200).json({ success: true, data: { message: 'Teacher deleted.' } });
  } catch (err) {
    console.error('DeleteTeacher:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getAllTeachers, getTeacherById, createTeacher, updateTeacher, deleteTeacher };
