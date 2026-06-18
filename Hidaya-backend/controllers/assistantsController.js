const pool = require('../db/connection');

const getAllAssistants = async (req, res) => {
  try {
    const [assistants] = await pool.query(
      `SELECT a.*,
        GROUP_CONCAT(ar.responsibility ORDER BY ar.responsibility SEPARATOR ',') AS resp_raw
       FROM assistants a
       LEFT JOIN assistant_responsibilities ar ON ar.assistant_id = a.id
       GROUP BY a.id ORDER BY a.full_name`
    );
    const result = assistants.map(a => ({
      ...a,
      responsibilities: a.resp_raw ? a.resp_raw.split(',') : [],
      resp_raw: undefined,
    }));
    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    console.error('GetAllAssistants:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

const getAssistantById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.*,
        GROUP_CONCAT(ar.responsibility SEPARATOR ',') AS resp_raw
       FROM assistants a
       LEFT JOIN assistant_responsibilities ar ON ar.assistant_id = a.id
       WHERE a.id = ? GROUP BY a.id`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Assistant not found.' });
    const assistant = { ...rows[0], responsibilities: rows[0].resp_raw ? rows[0].resp_raw.split(',') : [] };
    delete assistant.resp_raw;
    return res.status(200).json({ success: true, data: assistant });
  } catch (err) {
    console.error('GetAssistantById:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

const createAssistant = async (req, res) => {
  const { assistant_code, full_name, role_title, department, age, gender, phone,
          email, experience, rating, status, avatar_url, responsibilities } = req.body;
  if (!assistant_code || !full_name) {
    return res.status(400).json({ success: false, message: 'assistant_code and full_name required.' });
  }
  try {
    const [exists] = await pool.query('SELECT id FROM assistants WHERE assistant_code = ?', [assistant_code]);
    if (exists.length) return res.status(409).json({ success: false, message: 'Code already exists.' });

    const [result] = await pool.query(
      `INSERT INTO assistants
        (assistant_code,full_name,role_title,department,age,gender,phone,email,experience,rating,status,avatar_url)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [assistant_code, full_name, role_title||'Junior Assistant', department||null,
       age||null, gender||null, phone||null, email||null, experience||null,
       rating||0, status||'Active', avatar_url||null]
    );
    const aId = result.insertId;
    if (Array.isArray(responsibilities) && responsibilities.length) {
      const vals = responsibilities.map(r => [aId, r]);
      await pool.query('INSERT INTO assistant_responsibilities (assistant_id, responsibility) VALUES ?', [vals]);
    }
    const [newA] = await pool.query('SELECT * FROM assistants WHERE id = ?', [aId]);
    return res.status(201).json({ success: true, data: newA[0] });
  } catch (err) {
    console.error('CreateAssistant:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

const updateAssistant = async (req, res) => {
  const { full_name, role_title, department, age, gender, phone, email,
          experience, rating, status, avatar_url, responsibilities } = req.body;
  try {
    const [exists] = await pool.query('SELECT id FROM assistants WHERE id = ?', [req.params.id]);
    if (!exists.length) return res.status(404).json({ success: false, message: 'Assistant not found.' });

    await pool.query(
      `UPDATE assistants SET
        full_name   = COALESCE(?, full_name),
        role_title  = COALESCE(?, role_title),
        department  = COALESCE(?, department),
        age         = COALESCE(?, age),
        gender      = COALESCE(?, gender),
        phone       = COALESCE(?, phone),
        email       = COALESCE(?, email),
        experience  = COALESCE(?, experience),
        rating      = COALESCE(?, rating),
        status      = COALESCE(?, status),
        avatar_url  = COALESCE(?, avatar_url)
       WHERE id = ?`,
      [full_name||null, role_title||null, department||null, age||null, gender||null,
       phone||null, email||null, experience||null, rating||null, status||null,
       avatar_url||null, req.params.id]
    );
    if (Array.isArray(responsibilities)) {
      await pool.query('DELETE FROM assistant_responsibilities WHERE assistant_id = ?', [req.params.id]);
      if (responsibilities.length) {
        const vals = responsibilities.map(r => [req.params.id, r]);
        await pool.query('INSERT INTO assistant_responsibilities (assistant_id, responsibility) VALUES ?', [vals]);
      }
    }
    const [updated] = await pool.query('SELECT * FROM assistants WHERE id = ?', [req.params.id]);
    return res.status(200).json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('UpdateAssistant:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

const deleteAssistant = async (req, res) => {
  try {
    const [exists] = await pool.query('SELECT id FROM assistants WHERE id = ?', [req.params.id]);
    if (!exists.length) return res.status(404).json({ success: false, message: 'Assistant not found.' });
    await pool.query('DELETE FROM assistants WHERE id = ?', [req.params.id]);
    return res.status(200).json({ success: true, data: { message: 'Assistant deleted.' } });
  } catch (err) {
    console.error('DeleteAssistant:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getAllAssistants, getAssistantById, createAssistant, updateAssistant, deleteAssistant };
