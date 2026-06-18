const pool = require('../db/connection');

// ── Helper: fetch nisab from settings ────────────────────────────────────────
const getNisabValue = async () => {
  const [rows] = await pool.query("SELECT value FROM settings WHERE key_name = 'nisab_value'");
  return rows.length > 0 ? parseFloat(rows[0].value) : 595;
};

// ── Helper: calculate school net income from all real sources ─────────────────
//   Source 1: Student payments (is_paid = 1)
//   Source 2: Sponsorships (sponsorships table)
const getSchoolNetIncome = async () => {
  // Total collected student fees
  const [[fees]] = await pool.query(
    `SELECT COALESCE(SUM(amount), 0) AS total
     FROM payments WHERE is_paid = 1`
  );

  // Total sponsorship income
  const [[sponsorships]] = await pool.query(
    `SELECT COALESCE(SUM(amount), 0) AS total
     FROM sponsorships WHERE status = 'received'`
  ).catch(() => [[{ total: 0 }]]); // table may not exist yet

  const student_fees   = parseFloat(fees.total)        || 0;
  const sponsorship    = parseFloat(sponsorships.total) || 0;
  const total          = parseFloat((student_fees + sponsorship).toFixed(2));

  return { student_fees, sponsorship, total };
};

// ── Helper: compute zakat from income ─────────────────────────────────────────
const computeZakat = (annual_income, nisab_value) => {
  const is_liable      = annual_income >= nisab_value;
  const zakat_amount   = is_liable ? parseFloat((annual_income * 0.025).toFixed(2)) : 0;
  const monthly_zakat  = parseFloat((zakat_amount / 12).toFixed(2));
  const net_after_zakat = parseFloat((annual_income - zakat_amount).toFixed(2));
  return { is_liable, zakat_amount, monthly_zakat, net_after_zakat };
};

// ── GET /api/zakat/calculate ──────────────────────────────────────────────────
//   Returns zakat based on REAL school net income (fees + sponsorships)
const calculateZakat = async (req, res) => {
  try {
    const nisab_value  = await getNisabValue();
    const income       = await getSchoolNetIncome();
    const annual_income = income.total;
    const zakat        = computeZakat(annual_income, nisab_value);

    return res.status(200).json({
      success: true,
      data: {
        annual_income,
        nisab_value,
        ...zakat,
        // Breakdown by source
        income_sources: {
          student_fees:  income.student_fees,
          sponsorship:   income.sponsorship,
          total:         income.total,
        },
      },
    });
  } catch (err) {
    console.error('CalculateZakat:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── GET /api/zakat/history ────────────────────────────────────────────────────
const getZakatHistory = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM zakat_records WHERE user_id = ? ORDER BY calculated_at DESC LIMIT 20',
      [req.user.id]
    );
    return res.status(200).json({ success: true, data: rows });
  } catch (err) {
    console.error('GetZakatHistory:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── POST /api/zakat/save ──────────────────────────────────────────────────────
const saveZakatRecord = async (req, res) => {
  const { annual_income, nisab_value, zakat_amount, is_liable } = req.body;
  if ([annual_income, nisab_value, zakat_amount, is_liable].some(v => v === undefined)) {
    return res.status(400).json({ success: false, message: 'All fields required.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO zakat_records (user_id, annual_income, nisab_value, zakat_amount, is_liable)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, annual_income, nisab_value, zakat_amount, is_liable ? 1 : 0]
    );
    const [newRecord] = await pool.query('SELECT * FROM zakat_records WHERE id = ?', [result.insertId]);
    return res.status(201).json({ success: true, data: newRecord[0] });
  } catch (err) {
    console.error('SaveZakatRecord:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── GET /api/zakat/income-breakdown ──────────────────────────────────────────
//   Returns detailed breakdown of all income sources
const getIncomeBreakdown = async (req, res) => {
  try {
    // Per-grade fee collection
    const [byGrade] = await pool.query(
      `SELECT s.grade,
         COUNT(*) AS total_students,
         SUM(p.is_paid = 1) AS paid_count,
         SUM(CASE WHEN p.is_paid = 1 THEN p.amount ELSE 0 END) AS collected,
         SUM(CASE WHEN p.is_paid = 0 THEN p.amount ELSE 0 END) AS outstanding
       FROM payments p
       JOIN students s ON s.id = p.student_id
       GROUP BY s.grade
       ORDER BY s.grade`
    );

    // Sponsorships list
    const [sponsorships] = await pool.query(
      'SELECT * FROM sponsorships ORDER BY received_date DESC'
    ).catch(() => [[]]);

    // Totals
    const income = await getSchoolNetIncome();

    const nisab_value = await getNisabValue();
    const zakat       = computeZakat(income.total, nisab_value);

    return res.status(200).json({
      success: true,
      data: {
        by_grade:     byGrade,
        sponsorships: sponsorships,
        totals:       income,
        nisab_value,
        ...zakat,
      },
    });
  } catch (err) {
    console.error('GetIncomeBreakdown:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── POST /api/zakat/sponsorship ───────────────────────────────────────────────
//   Add a sponsorship income record
const addSponsorship = async (req, res) => {
  const { donor_name, amount, description, received_date } = req.body;
  if (!donor_name || !amount) {
    return res.status(400).json({ success: false, message: 'donor_name and amount are required.' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO sponsorships (donor_name, amount, description, received_date, status, recorded_by)
       VALUES (?, ?, ?, ?, 'received', ?)`,
      [donor_name, parseFloat(amount), description || null,
       received_date || new Date().toISOString().split('T')[0], req.user.id]
    );
    const [row] = await pool.query('SELECT * FROM sponsorships WHERE id = ?', [result.insertId]);
    return res.status(201).json({ success: true, data: row[0] });
  } catch (err) {
    console.error('AddSponsorship:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

// ── DELETE /api/zakat/sponsorship/:id ────────────────────────────────────────
const deleteSponsorship = async (req, res) => {
  try {
    await pool.query('DELETE FROM sponsorships WHERE id = ?', [req.params.id]);
    return res.status(200).json({ success: true, data: { message: 'Deleted.' } });
  } catch (err) {
    console.error('DeleteSponsorship:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
};

module.exports = {
  calculateZakat,
  getZakatHistory,
  saveZakatRecord,
  getIncomeBreakdown,
  addSponsorship,
  deleteSponsorship,
};
