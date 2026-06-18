const pool = require('../db/connection');

// GET /api/attendance?type=teacher&date=2026-06-16
const getAttendance = async (req, res) => {
  const { type, date, entity_id } = req.query;
  try {
    let query = 'SELECT * FROM attendance WHERE 1=1';
    const params = [];
    if (type)      { query += ' AND entity_type = ?'; params.push(type); }
    if (date)      { query += ' AND date = ?';        params.push(date); }
    if (entity_id) { query += ' AND entity_id = ?';   params.push(entity_id); }
    query += ' ORDER BY date DESC';

    const [rows] = await pool.query(query, params);
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetAttendance:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/attendance  — submit attendance (upsert)
const saveAttendance = async (req, res) => {
  const { records } = req.body;
  // records = [{ entity_type, entity_id, date, status }]
  if (!Array.isArray(records) || !records.length) {
    return res.status(400).json({ success: false, message: 'records array is required.' });
  }
  try {
    for (const r of records) {
      await pool.query(
        `INSERT INTO attendance (entity_type, entity_id, date, status, confirmed_by, confirmed_at)
         VALUES (?,?,?,?,?,NOW())
         ON DUPLICATE KEY UPDATE
           status       = VALUES(status),
           confirmed_by = VALUES(confirmed_by),
           confirmed_at = NOW()`,
        [r.entity_type, r.entity_id, r.date, r.status || 'Present', req.user.id]
      );
    }
    return res.status(200).json({ success: true, data: { message: `${records.length} records saved.` } });
  } catch (err) {
    console.error('SaveAttendance:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/attendance/stats  — summary per entity type
const getAttendanceStats = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT entity_type,
        COUNT(*) AS total,
        SUM(status = 'Present') AS present,
        SUM(status = 'Absent')  AS absent,
        SUM(status = 'Late')    AS late,
        ROUND(SUM(status = 'Present') / COUNT(*) * 100, 1) AS pct
       FROM attendance
       GROUP BY entity_type`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetAttendanceStats:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getAttendance, saveAttendance, getAttendanceStats };
