const pool = require('../db/connection');

const gradeLabel = (total) => {
  if (total === null || total === undefined) return '—';
  if (total >= 90) return 'A+';
  if (total >= 85) return 'A';
  if (total >= 80) return 'A-';
  if (total >= 75) return 'B+';
  if (total >= 70) return 'B';
  if (total >= 65) return 'B-';
  if (total >= 60) return 'C';
  return 'F';
};

// GET /api/results  — all results (manager/owner) or own teacher's results
const getAllResults = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT sr.*, s.full_name AS student_name, s.grade, s.student_code,
              sub.name AS subject_name
       FROM student_results sr
       JOIN students s   ON s.id  = sr.student_id
       JOIN subjects sub ON sub.id = sr.subject_id
       ORDER BY s.grade, s.full_name, sub.name, sr.semester`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetAllResults:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/results/student/:studentId
const getStudentResults = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT sr.*, sub.name AS subject_name
       FROM student_results sr
       JOIN subjects sub ON sub.id = sr.subject_id
       WHERE sr.student_id = ?
       ORDER BY sub.name, sr.semester`,
      [req.params.studentId]
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetStudentResults:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/results  — upsert a result row
const saveResult = async (req, res) => {
  const { student_id, subject_id, semester, assignment, class_work, mid_exam, final_exam } = req.body;

  if (!student_id || !subject_id || !semester) {
    return res.status(400).json({ success: false, message: 'student_id, subject_id, semester required.' });
  }

  const a  = Number(assignment  || 0);
  const cw = Number(class_work  || 0);
  const me = Number(mid_exam    || 0);
  const fe = Number(final_exam  || 0);

  // Validate bounds
  if (a > 10 || cw > 10 || me > 30 || fe > 50) {
    return res.status(400).json({ success: false, message: 'Marks exceed allowed maximums (10/10/30/50).' });
  }

  const total = a + cw + me + fe;
  const gl    = gradeLabel(total);

  try {
    await pool.query(
      `INSERT INTO student_results
        (student_id, subject_id, semester, assignment, class_work, mid_exam, final_exam, grade_label, submitted_by)
       VALUES (?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE
        assignment  = VALUES(assignment),
        class_work  = VALUES(class_work),
        mid_exam    = VALUES(mid_exam),
        final_exam  = VALUES(final_exam),
        grade_label = VALUES(grade_label),
        submitted_by = VALUES(submitted_by),
        updated_at  = NOW()`,
      [student_id, subject_id, semester, a, cw, me, fe, gl, req.user.id]
    );

    const [result] = await pool.query(
      `SELECT sr.*, sub.name AS subject_name
       FROM student_results sr
       JOIN subjects sub ON sub.id = sr.subject_id
       WHERE sr.student_id = ? AND sr.subject_id = ? AND sr.semester = ?`,
      [student_id, subject_id, semester]
    );

    return res.status(200).json({ success: true, data: result[0] });
  } catch (err) {
    console.error('SaveResult:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/results/subjects  — list all subjects
const getSubjects = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM subjects ORDER BY name');
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetSubjects:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getAllResults, getStudentResults, saveResult, getSubjects };
