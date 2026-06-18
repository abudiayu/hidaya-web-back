const pool = require('../db/connection');

// GET /api/settings
const getAllSettings = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM settings ORDER BY key_name');
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetAllSettings:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// PUT /api/settings/:key
const updateSetting = async (req, res) => {
  const { value } = req.body;
  if (value === undefined || value === null) {
    return res.status(400).json({ success: false, message: 'value is required.' });
  }
  try {
    await pool.query(
      `INSERT INTO settings (key_name, value, updated_by)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE value = ?, updated_by = ?, updated_at = NOW()`,
      [req.params.key, value, req.user.id, value, req.user.id]
    );
    const [updated] = await pool.query('SELECT * FROM settings WHERE key_name = ?', [req.params.key]);
    return res.status(200).json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('UpdateSetting:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getAllSettings, updateSetting };
