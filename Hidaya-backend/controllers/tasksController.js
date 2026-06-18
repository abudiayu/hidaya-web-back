const pool = require('../db/connection');

// GET /api/tasks
const getAllTasks = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT t.*,
        u.full_name AS assigned_by_name,
        CASE t.assignee_type
          WHEN 'teacher'   THEN (SELECT full_name FROM teachers   WHERE id = t.assignee_id)
          WHEN 'assistant' THEN (SELECT full_name FROM assistants WHERE id = t.assignee_id)
        END AS assignee_name
       FROM tasks t
       JOIN users u ON u.id = t.assigned_by
       ORDER BY t.created_at DESC`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetAllTasks:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/tasks
const createTask = async (req, res) => {
  const { assignee_type, assignee_id, description, due_date } = req.body;
  if (!assignee_type || !assignee_id || !description) {
    return res.status(400).json({ success: false, message: 'assignee_type, assignee_id and description are required.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO tasks (assigned_by, assignee_type, assignee_id, description, due_date)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, assignee_type, assignee_id, description, due_date || null]
    );
    const [newTask] = await pool.query('SELECT * FROM tasks WHERE id = ?', [result.insertId]);
    return res.status(201).json({ success: true, data: newTask[0] });
  } catch (err) {
    console.error('CreateTask:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// PUT /api/tasks/:id
const updateTask = async (req, res) => {
  const { status, description, due_date } = req.body;
  try {
    const [exists] = await pool.query('SELECT id FROM tasks WHERE id = ?', [req.params.id]);
    if (!exists.length) return res.status(404).json({ success: false, message: 'Task not found.' });

    const completed_at = status === 'completed' ? new Date() : null;
    await pool.query(
      `UPDATE tasks SET
        status       = COALESCE(?, status),
        description  = COALESCE(?, description),
        due_date     = COALESCE(?, due_date),
        completed_at = IF(? = 'completed', NOW(), completed_at)
       WHERE id = ?`,
      [status||null, description||null, due_date||null, status||'', req.params.id]
    );
    const [updated] = await pool.query('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
    return res.status(200).json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('UpdateTask:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// DELETE /api/tasks/:id
const deleteTask = async (req, res) => {
  try {
    await pool.query('DELETE FROM tasks WHERE id = ?', [req.params.id]);
    return res.status(200).json({ success: true, data: { message: 'Task deleted.' } });
  } catch (err) {
    console.error('DeleteTask:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getAllTasks, createTask, updateTask, deleteTask };
