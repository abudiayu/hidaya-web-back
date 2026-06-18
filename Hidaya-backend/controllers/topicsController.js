const pool = require('../db/connection');

// GET /api/topics?teacher_id=1&date=2026-06-16
const getTopics = async (req, res) => {
  const { teacher_id, date } = req.query;
  try {
    let query = `SELECT dt.*, t.full_name AS teacher_name
                 FROM daily_topics dt
                 JOIN teachers t ON t.id = dt.teacher_id
                 WHERE 1=1`;
    const params = [];
    if (teacher_id) { query += ' AND dt.teacher_id = ?'; params.push(teacher_id); }
    if (date)       { query += ' AND dt.date = ?';       params.push(date); }
    query += ' ORDER BY dt.date DESC, dt.created_at DESC';

    const [rows] = await pool.query(query, params);
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetTopics:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/topics
const createTopic = async (req, res) => {
  const { teacher_id, subject, date, title, description, submitted_at } = req.body;
  if (!teacher_id || !subject || !date || !title) {
    return res.status(400).json({ success: false, message: 'teacher_id, subject, date, title required.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO daily_topics (teacher_id, subject, date, title, description, submitted_at)
       VALUES (?,?,?,?,?,?)`,
      [teacher_id, subject, date, title, description || null, submitted_at || null]
    );
    const [newTopic] = await pool.query('SELECT * FROM daily_topics WHERE id = ?', [result.insertId]);
    return res.status(201).json({ success: true, data: newTopic[0] });
  } catch (err) {
    console.error('CreateTopic:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getTopics, createTopic };
