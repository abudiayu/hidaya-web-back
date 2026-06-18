const pool = require('../db/connection');

// ── GET /api/reports/overview ─────────────────────────────────────────────────
const getReportsOverview = async (req, res) => {
  try {
    const [[studentAvg]] = await pool.query(
      `SELECT ROUND(AVG(total), 1) AS avg_score FROM student_results WHERE total IS NOT NULL`
    );
    const [[taskRate]] = await pool.query(
      `SELECT ROUND(SUM(status='completed') / NULLIF(COUNT(*),0) * 100, 1) AS rate
       FROM tasks WHERE assignee_type = 'teacher'`
    );
    const [[attRate]] = await pool.query(
      `SELECT ROUND(SUM(status='Present') / NULLIF(COUNT(*),0) * 100, 1) AS rate FROM attendance`
    );
    const [[topGrade]] = await pool.query(
      `SELECT s.grade, ROUND(AVG(sr.total), 1) AS avg_score
       FROM student_results sr JOIN students s ON s.id = sr.student_id
       WHERE sr.total IS NOT NULL GROUP BY s.grade ORDER BY avg_score DESC LIMIT 1`
    );
    const [[counts]] = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM students  WHERE status='Active') AS total_students,
        (SELECT COUNT(*) FROM teachers  WHERE status='Active') AS total_teachers,
        (SELECT COUNT(*) FROM assistants WHERE status='Active') AS total_assistants`
    );
    // Payment stats
    const [[payStats]] = await pool.query(
      `SELECT COUNT(*) AS total_payments,
        SUM(is_paid=1) AS paid_count,
        SUM(is_paid=0) AS unpaid_count,
        COALESCE(SUM(CASE WHEN is_paid=1 THEN amount END),0) AS collected
       FROM payments`
    );
    return res.status(200).json({
      success: true,
      data: {
        student_avg_score: studentAvg?.avg_score ?? 0,
        teacher_task_rate: taskRate?.rate ?? 0,
        attendance_rate:   attRate?.rate ?? 0,
        top_grade:         topGrade?.grade ?? 'N/A',
        ...counts,
        ...payStats,
      },
    });
  } catch (err) {
    console.error('GetReportsOverview:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── GET /api/reports/teacher-tasks ───────────────────────────────────────────
const getTeacherTaskStats = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT t.full_name, t.teacher_code,
        COUNT(tk.id) AS total_tasks,
        SUM(tk.status='completed') AS done_tasks,
        ROUND(SUM(tk.status='completed') / NULLIF(COUNT(tk.id),0) * 100, 0) AS completion_pct
       FROM teachers t
       LEFT JOIN tasks tk ON tk.assignee_type='teacher' AND tk.assignee_id=t.id
       GROUP BY t.id ORDER BY t.full_name`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetTeacherTaskStats:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── GET /api/reports/grade-distribution ──────────────────────────────────────
const getGradeDistribution = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT grade, COUNT(*) AS count FROM students WHERE status='Active'
       GROUP BY grade ORDER BY grade`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetGradeDistribution:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── GET /api/reports/attendance-breakdown ─────────────────────────────────────
const getAttendanceBreakdown = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT entity_type,
        ROUND(SUM(status='Present') / NULLIF(COUNT(*),0) * 100, 0) AS pct
       FROM attendance GROUP BY entity_type`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetAttendanceBreakdown:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── POST /api/reports/generate ────────────────────────────────────────────────
// Manager generates a report snapshot — saves to reports table
// Body (JSON): { term, notes, comment, document_name, document_data, document_type }
// document_data = base64-encoded file content
const generateReport = async (req, res) => {
  const { term, notes, comment, document_name, document_data, document_type } = req.body;
  if (!term) return res.status(400).json({ success: false, message: 'term is required.' });

  try {
    // Gather all live stats
    const [[sAvg]]  = await pool.query(`SELECT ROUND(AVG(total),1) AS v FROM student_results WHERE total IS NOT NULL`);
    const [[tRate]] = await pool.query(`SELECT ROUND(SUM(status='completed')/NULLIF(COUNT(*),0)*100,1) AS v FROM tasks WHERE assignee_type='teacher'`);
    const [[aRate]] = await pool.query(`SELECT ROUND(SUM(status='Present')/NULLIF(COUNT(*),0)*100,1) AS v FROM attendance`);
    const [[topG]]  = await pool.query(`SELECT s.grade, ROUND(AVG(sr.total),1) AS avg FROM student_results sr JOIN students s ON s.id=sr.student_id WHERE sr.total IS NOT NULL GROUP BY s.grade ORDER BY avg DESC LIMIT 1`);
    const [[cnts]]  = await pool.query(`SELECT (SELECT COUNT(*) FROM students WHERE status='Active') AS ts, (SELECT COUNT(*) FROM teachers WHERE status='Active') AS tt, (SELECT COUNT(*) FROM assistants WHERE status='Active') AS ta`);

    // Convert base64 doc to Buffer if provided
    let docBuffer = null;
    if (document_data) {
      // Strip data URL prefix if present (data:application/pdf;base64,...)
      const base64 = document_data.includes(',') ? document_data.split(',')[1] : document_data;
      docBuffer = Buffer.from(base64, 'base64');
    }

    const [result] = await pool.query(
      `INSERT INTO reports
       (generated_by, term, student_avg_score, teacher_task_rate, attendance_rate,
        top_grade, total_students, total_teachers, total_assistants,
        notes, comment, document_name, document_data, document_type, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')`,
      [
        req.user.id, term,
        sAvg.v ?? 0, tRate.v ?? 0, aRate.v ?? 0, topG?.grade ?? 'N/A',
        cnts.ts, cnts.tt, cnts.ta,
        notes || null, comment || null,
        document_name || null, docBuffer, document_type || null,
      ]
    );

    // Return without document_data (too large)
    const [newRpt] = await pool.query(
      `SELECT r.id, r.term, r.student_avg_score, r.teacher_task_rate, r.attendance_rate,
              r.top_grade, r.total_students, r.total_teachers, r.total_assistants,
              r.notes, r.comment, r.document_name, r.document_type,
              r.status, r.sent_at, r.created_at, u.full_name AS generated_by_name
       FROM reports r LEFT JOIN users u ON u.id=r.generated_by WHERE r.id=?`,
      [result.insertId]
    );
    return res.status(201).json({ success: true, data: newRpt[0] });
  } catch (err) {
    console.error('GenerateReport:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── PUT /api/reports/:id/send ─────────────────────────────────────────────────
// Manager sends a generated report to the owner
const sendReport = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM reports WHERE id=?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Report not found.' });

    await pool.query(
      `UPDATE reports SET status='sent', sent_at=NOW(), sent_by=? WHERE id=?`,
      [req.user.id, req.params.id]
    );
    const [updated] = await pool.query(
      `SELECT r.*, u.full_name AS generated_by_name
       FROM reports r LEFT JOIN users u ON u.id=r.generated_by WHERE r.id=?`,
      [req.params.id]
    );
    return res.status(200).json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('SendReport:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── GET /api/reports/list ─────────────────────────────────────────────────────
// Manager sees all their generated reports (no blob data)
const getReportsList = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.id, r.term, r.student_avg_score, r.teacher_task_rate, r.attendance_rate,
              r.top_grade, r.total_students, r.total_teachers, r.total_assistants,
              r.notes, r.comment, r.document_name, r.document_type,
              r.status, r.sent_at, r.created_at, u.full_name AS generated_by_name
       FROM reports r LEFT JOIN users u ON u.id=r.generated_by
       ORDER BY r.created_at DESC`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetReportsList:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── GET /api/reports/sent ─────────────────────────────────────────────────────
// Owner sees all reports sent by the manager (no blob data)
const getSentReports = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.id, r.term, r.student_avg_score, r.teacher_task_rate, r.attendance_rate,
              r.top_grade, r.total_students, r.total_teachers, r.total_assistants,
              r.notes, r.comment, r.document_name, r.document_type,
              r.status, r.sent_at, r.created_at, u.full_name AS generated_by_name
       FROM reports r LEFT JOIN users u ON u.id=r.generated_by
       WHERE r.status='sent'
       ORDER BY r.sent_at DESC`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetSentReports:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── GET /api/reports/:id/document ────────────────────────────────────────────
// Download attached document (manager or owner)
const downloadDocument = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT document_name, document_data, document_type FROM reports WHERE id=?',
      [req.params.id]
    );
    if (!rows.length || !rows[0].document_data) {
      return res.status(404).json({ success: false, message: 'No document attached.' });
    }
    const { document_name, document_data, document_type } = rows[0];
    res.setHeader('Content-Disposition', `attachment; filename="${document_name || 'report'}"`);
    res.setHeader('Content-Type', document_type || 'application/octet-stream');
    res.send(document_data);
  } catch (err) {
    console.error('DownloadDocument:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── DELETE /api/reports/:id ───────────────────────────────────────────────────
const deleteReport = async (req, res) => {
  try {
    await pool.query('DELETE FROM reports WHERE id=?', [req.params.id]);
    return res.status(200).json({ success: true, data: { message: 'Report deleted.' } });
  } catch (err) {
    console.error('DeleteReport:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = {
  getReportsOverview, getTeacherTaskStats, getGradeDistribution, getAttendanceBreakdown,
  generateReport, sendReport, getReportsList, getSentReports, deleteReport, downloadDocument,
};
