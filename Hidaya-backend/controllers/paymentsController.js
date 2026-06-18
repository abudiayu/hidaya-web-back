const pool = require('../db/connection');

// GET /api/payments
const getAllPayments = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, s.full_name, s.full_name_am, s.grade, s.phone, s.age, s.student_code
       FROM payments p
       JOIN students s ON s.id = p.student_id
       ORDER BY p.created_at DESC`
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetAllPayments:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// POST /api/payments  — create payment record for a student
const createPayment = async (req, res) => {
  const { student_id, amount, is_paid, paid_date, term } = req.body;
  if (!student_id || !amount) {
    return res.status(400).json({ success: false, message: 'student_id and amount are required.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO payments (student_id, amount, is_paid, paid_date, term, recorded_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [student_id, amount, is_paid ? 1 : 0, paid_date || null, term || null, req.user.id]
    );
    const [newP] = await pool.query(
      `SELECT p.*, s.full_name, s.grade, s.student_code
       FROM payments p JOIN students s ON s.id = p.student_id
       WHERE p.id = ?`,
      [result.insertId]
    );
    return res.status(201).json({ success: true, data: newP[0] });
  } catch (err) {
    console.error('CreatePayment:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// PUT /api/payments/:id/toggle  — toggle paid/unpaid
const togglePayment = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM payments WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Payment not found.' });

    const newPaid = !rows[0].is_paid;
    const paidDate = newPaid ? new Date().toISOString().split('T')[0] : null;

    await pool.query(
      'UPDATE payments SET is_paid = ?, paid_date = ?, recorded_by = ? WHERE id = ?',
      [newPaid ? 1 : 0, paidDate, req.user.id, req.params.id]
    );
    const [updated] = await pool.query(
      `SELECT p.*, s.full_name, s.grade, s.student_code
       FROM payments p JOIN students s ON s.id = p.student_id WHERE p.id = ?`,
      [req.params.id]
    );
    return res.status(200).json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('TogglePayment:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// GET /api/payments/stats
const getPaymentStats = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT
        COUNT(*) AS total,
        SUM(is_paid = 1) AS paid,
        SUM(is_paid = 0) AS not_paid,
        SUM(CASE WHEN is_paid = 1 THEN amount ELSE 0 END) AS collected
       FROM payments`
    );
    return res.status(200).json({ success: true, data: rows[0] });
  } catch (err) {
    console.error('GetPaymentStats:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = { getAllPayments, createPayment, togglePayment, getPaymentStats };
