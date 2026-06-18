const pool = require('../db/connection');

// GET /api/timetable — full 5×5 grid
const getTimetable = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT tt.*, t.full_name AS teacher_name
       FROM timetable tt
       LEFT JOIN teachers t ON t.id = tt.teacher_id
       ORDER BY FIELD(tt.day_name,'Mon','Tue','Wed','Thu','Fri'), tt.period`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetTimetable:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// PUT /api/timetable/:day/:period  — upsert a single slot
const updateSlot = async (req, res) => {
  const { day, period } = req.params;
  const { subject, teacher_id, grade, class_name } = req.body;
  try {
    await pool.query(
      `INSERT INTO timetable (day_name, period, subject, teacher_id, grade, class_name, updated_by)
       VALUES (?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE
         subject    = VALUES(subject),
         teacher_id = VALUES(teacher_id),
         grade      = VALUES(grade),
         class_name = VALUES(class_name),
         updated_by = VALUES(updated_by),
         updated_at = NOW()`,
      [day, period, subject || null, teacher_id || null,
       grade || null, class_name || null, req.user.id]
    );
    const [updated] = await pool.query(
      `SELECT tt.*, t.full_name AS teacher_name
       FROM timetable tt
       LEFT JOIN teachers t ON t.id = tt.teacher_id
       WHERE tt.day_name = ? AND tt.period = ?`,
      [day, period]
    );
    return res.status(200).json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('UpdateSlot:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getTimetable, updateSlot };
