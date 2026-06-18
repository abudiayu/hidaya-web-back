/**
 * Hidaya DB Seed Script
 * Run:  node db/seed.js
 *
 * ALWAYS re-hashes and overwrites all user passwords.
 * Safe to run multiple times — uses ON DUPLICATE KEY UPDATE.
 */
require('dotenv').config();
const pool   = require('./connection');
const bcrypt = require('bcryptjs');

async function seed() {
  console.log('\n🌱 Seeding Hidaya database…\n');

  const hash = (p) => bcrypt.hash(p, 10);

  // ── 1. USERS ─────────────────────────────────────────────────────────────
  // Passwords are ALWAYS re-hashed so stale DB hashes can never block login.
  const users = [
    { login_id:'owner01', full_name:'School Owner', email:'owner@hidaya.edu',   password: await hash('owner123'),   role:'owner',     income:120000 },
    { login_id:'mgr01',   full_name:'Mr. Hassan',   email:'manager@hidaya.edu', password: await hash('manager123'), role:'manager',   income:0 },
    { login_id:'a01',     full_name:'Khalid Omar',  email:'khalid@hidaya.edu',  password: await hash('pass01'),     role:'assistant', income:0 },
    { login_id:'a02',     full_name:'Noor Fatima',  email:'noor@hidaya.edu',    password: await hash('pass02'),     role:'assistant', income:0 },
    { login_id:'t01',     full_name:'Mr. Ali',      email:'ali@hidaya.edu',     password: await hash('pass01'),     role:'teacher',   income:0 },
    { login_id:'t02',     full_name:'Ms. Sara',     email:'sara@hidaya.edu',    password: await hash('pass02'),     role:'teacher',   income:0 },
    { login_id:'t03',     full_name:'Mr. Omar',     email:'omar@hidaya.edu',    password: await hash('pass03'),     role:'teacher',   income:0 },
    { login_id:'t04',     full_name:'Ms. Fatima',   email:'fatima@hidaya.edu',  password: await hash('pass04'),     role:'teacher',   income:0 },
  ];

  for (const u of users) {
    await pool.query(
      `INSERT INTO users (login_id, full_name, email, password, role, income)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         full_name = VALUES(full_name),
         email     = VALUES(email),
         password  = VALUES(password),
         role      = VALUES(role),
         income    = VALUES(income)`,
      [u.login_id, u.full_name, u.email, u.password, u.role, u.income]
    );
  }
  console.log('✅ Users seeded  (passwords force-updated)');

  // Fetch user IDs for FK linking
  const [uRows] = await pool.query('SELECT id, login_id FROM users');
  const uid = {};
  uRows.forEach(r => { uid[r.login_id] = r.id; });

  // ── 2. SETTINGS ──────────────────────────────────────────────────────────
  const settings = [
    ['school_name',           'Hidaya Islamic Academy'],
    ['school_year',           '2025-2026'],
    ['current_term',          'Term 1 2026'],
    ['nisab_value',           '595'],
    ['payment_amount_grade7', '1200'],
    ['payment_amount_grade8', '1500'],
    ['payment_amount_grade9', '1800'],
  ];
  for (const [key, val] of settings) {
    await pool.query(
      `INSERT INTO settings (key_name, value) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE value = value`,
      [key, val]
    );
  }
  console.log('✅ Settings seeded');

  // ── 3. SUBJECTS ──────────────────────────────────────────────────────────
  for (const name of ['Mathematics','Science','English','Arabic','History','Physics','Chemistry','Biology']) {
    await pool.query(
      `INSERT INTO subjects (name) VALUES (?) ON DUPLICATE KEY UPDATE name = name`,
      [name]
    );
  }
  console.log('✅ Subjects seeded');

  // ── 4. TEACHERS ──────────────────────────────────────────────────────────
  const teachers = [
    { code:'T001', user:'t01', name:'Mr. Ali',    subject:'Mathematics', dept:'Mathematics', branch:'Main Campus',  age:34, gender:'Male',   phone:'+251555-0201', email:'ali@hidaya.edu',    exp:'8 years',  rating:4.7, status:'Active',   topic:'Quadratic Equations — Chapter 5',   classes:['Grade 7A','Grade 8B','Grade 9A'] },
    { code:'T002', user:'t02', name:'Ms. Sara',   subject:'Science',     dept:'Sciences',    branch:'Main Campus',  age:29, gender:'Female', phone:'+251555-0202', email:'sara@hidaya.edu',   exp:'5 years',  rating:4.9, status:'Active',   topic:'Cell Division — Mitosis & Meiosis', classes:['Grade 8A','Grade 9B'] },
    { code:'T003', user:'t03', name:'Mr. Omar',   subject:'English',     dept:'Languages',   branch:'North Branch', age:41, gender:'Male',   phone:'+251555-0203', email:'omar@hidaya.edu',   exp:'14 years', rating:3.8, status:'On Leave', topic:'Essay Writing — Argumentative Style',classes:['Grade 7B','Grade 8A'] },
    { code:'T004', user:'t04', name:'Ms. Fatima', subject:'History',     dept:'Humanities',  branch:'Main Campus',  age:36, gender:'Female', phone:'+251555-0204', email:'fatima@hidaya.edu', exp:'9 years',  rating:4.6, status:'Active',   topic:'The Ottoman Empire — Rise and Fall', classes:['Grade 9A','Grade 9B'] },
  ];

  for (const t of teachers) {
    const [r] = await pool.query(
      `INSERT INTO teachers (teacher_code, user_id, full_name, subject, department, branch, age, gender, phone, email, experience, rating, status, current_topic)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         user_id       = VALUES(user_id),
         full_name     = VALUES(full_name),
         status        = VALUES(status),
         current_topic = VALUES(current_topic)`,
      [t.code, uid[t.user]||null, t.name, t.subject, t.dept, t.branch, t.age, t.gender, t.phone, t.email, t.exp, t.rating, t.status, t.topic]
    );
    const tid = r.insertId || (await pool.query('SELECT id FROM teachers WHERE teacher_code=?', [t.code]))[0][0].id;
    await pool.query('DELETE FROM teacher_classes WHERE teacher_id=?', [tid]);
    for (const cls of t.classes) {
      await pool.query('INSERT INTO teacher_classes (teacher_id, class_name) VALUES (?,?)', [tid, cls]);
    }
  }
  console.log('✅ Teachers seeded');

  // ── 5. ASSISTANTS ─────────────────────────────────────────────────────────
  const assistants = [
    { code:'A001', user:'a01', name:'Khalid Omar', role_title:'Senior Assistant', dept:'Academic Affairs', age:27, gender:'Male',   phone:'+251555-0301', email:'khalid.omar@hidaya.edu', exp:'4 years', rating:4.5, status:'Active',
      resp:['Teacher Monitoring','Timetable Management','Task Coordination','Report Compilation'] },
    { code:'A002', user:'a02', name:'Noor Fatima',  role_title:'Junior Assistant', dept:'Student Affairs',  age:23, gender:'Female', phone:'+251555-0302', email:'noor.fatima@hidaya.edu',  exp:'1 year',  rating:4.8, status:'Active',
      resp:['Student Records','Attendance Tracking','Parent Communication','Event Coordination'] },
  ];

  for (const a of assistants) {
    const [r] = await pool.query(
      `INSERT INTO assistants (assistant_code, user_id, full_name, role_title, department, age, gender, phone, email, experience, rating, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         user_id   = VALUES(user_id),
         full_name = VALUES(full_name)`,
      [a.code, uid[a.user]||null, a.name, a.role_title, a.dept, a.age, a.gender, a.phone, a.email, a.exp, a.rating, a.status]
    );
    const aid = r.insertId || (await pool.query('SELECT id FROM assistants WHERE assistant_code=?', [a.code]))[0][0].id;
    await pool.query('DELETE FROM assistant_responsibilities WHERE assistant_id=?', [aid]);
    for (const resp of a.resp) {
      await pool.query('INSERT INTO assistant_responsibilities (assistant_id, responsibility) VALUES (?,?)', [aid, resp]);
    }
  }
  console.log('✅ Assistants seeded');

  // ── 6. STUDENTS ──────────────────────────────────────────────────────────
  const students = [
    { code:'S001', name:'Ali Hassan',     am:'አሊ ሃሰን',      grade:'Grade 8', age:14, gender:'Male',   phone:'+251911001001', email:'ali.hassan@hidaya.edu',    status:'Active' },
    { code:'S002', name:'Sara Ahmed',     am:'ሳራ አህመድ',     grade:'Grade 8', age:13, gender:'Female', phone:'+251911001002', email:'sara.ahmed@hidaya.edu',    status:'Active' },
    { code:'S003', name:'Omar Khalid',    am:'ዑመር ካሊድ',    grade:'Grade 9', age:15, gender:'Male',   phone:'+251911001003', email:'omar.khalid@hidaya.edu',   status:'Active' },
    { code:'S004', name:'Fatima Noor',    am:'ፋጢማ ኑር',     grade:'Grade 9', age:15, gender:'Female', phone:'+251911001004', email:'fatima.noor@hidaya.edu',   status:'Active' },
    { code:'S005', name:'Yusuf Ibrahim',  am:'ዩሱፍ ኢብራሂም',  grade:'Grade 7', age:12, gender:'Male',   phone:'+251911001005', email:'yusuf.ibrahim@hidaya.edu', status:'Active' },
    { code:'S006', name:'Amina Tesfaye',  am:'አሚና ተስፋዬ',    grade:'Grade 8', age:14, gender:'Female', phone:'+251911001006', email:'amina.tesfaye@hidaya.edu', status:'Active' },
    { code:'S007', name:'Bilal Mohammed', am:'ቢላል መሐመድ',   grade:'Grade 7', age:13, gender:'Male',   phone:'+251911001007', email:'bilal.m@hidaya.edu',       status:'Active' },
    { code:'S008', name:'Hana Bekele',    am:'ሃና በቀለ',      grade:'Grade 8', age:14, gender:'Female', phone:'+251911001008', email:'hana.bekele@hidaya.edu',   status:'Active' },
    { code:'S009', name:'Dawit Alemu',    am:'ዳዊት አለሙ',    grade:'Grade 9', age:15, gender:'Male',   phone:'+251911001009', email:'dawit.alemu@hidaya.edu',   status:'Active' },
    { code:'S010', name:'Meron Abate',    am:'ሜሮን አባተ',     grade:'Grade 8', age:13, gender:'Female', phone:'+251911001010', email:'meron.abate@hidaya.edu',   status:'Active' },
  ];

  for (const s of students) {
    await pool.query(
      `INSERT INTO students (student_code, full_name, full_name_am, grade, age, gender, phone, email, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE full_name = VALUES(full_name)`,
      [s.code, s.name, s.am, s.grade, s.age, s.gender, s.phone, s.email, s.status]
    );
  }
  console.log('✅ Students seeded');

  // ── 7. PAYMENTS ──────────────────────────────────────────────────────────
  const amountMap = { 'Grade 7': 1200, 'Grade 8': 1500, 'Grade 9': 1800 };
  const [sRows] = await pool.query('SELECT id, grade FROM students');
  const paidFlags = [true, false, true, false, true, true, false, true, false, true];
  for (let i = 0; i < sRows.length; i++) {
    const s    = sRows[i];
    const amt  = amountMap[s.grade] || 1500;
    const paid = paidFlags[i % paidFlags.length];
    // One payment per student — skip if already exists
    const [existing] = await pool.query('SELECT id FROM payments WHERE student_id=?', [s.id]);
    if (!existing.length) {
      await pool.query(
        `INSERT INTO payments (student_id, amount, is_paid, paid_date, term, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [s.id, amt, paid ? 1 : 0, paid ? '2026-01-10' : null, 'Term 1 2026', uid['mgr01'] || null]
      );
    }
  }
  console.log('✅ Payments seeded');

  // ── 8. TASKS ─────────────────────────────────────────────────────────────
  const [tRows] = await pool.query('SELECT id FROM teachers ORDER BY id LIMIT 4');
  const taskDescs = [
    'Submit weekly report',
    'Update student records',
    'Confirm attendance logs',
    'Prepare term assessment',
  ];
  const taskStatuses = ['completed', 'pending', 'pending', 'in_progress'];
  // Only insert if no tasks exist yet
  const [taskCount] = await pool.query('SELECT COUNT(*) AS cnt FROM tasks');
  if (taskCount[0].cnt === 0) {
    for (let i = 0; i < tRows.length; i++) {
      await pool.query(
        `INSERT INTO tasks (assigned_by, assignee_type, assignee_id, description, due_date, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [uid['mgr01'] || 1, 'teacher', tRows[i].id, taskDescs[i], '2026-07-01', taskStatuses[i]]
      );
    }
  }
  console.log('✅ Tasks seeded');

  // ── 9. TIMETABLE ─────────────────────────────────────────────────────────
  const days     = ['Mon','Tue','Wed','Thu','Fri'];
  const periods  = ['8:00','9:00','10:00','11:00','12:00'];
  const subjects = ['Mathematics','Science','English','History','Arabic'];
  const [teacherRows] = await pool.query('SELECT id FROM teachers ORDER BY id LIMIT 4');

  for (let di = 0; di < days.length; di++) {
    for (let pi = 0; pi < periods.length; pi++) {
      const tid = teacherRows[(di + pi) % teacherRows.length]?.id || null;
      await pool.query(
        `INSERT INTO timetable (day_name, period, subject, teacher_id, grade, class_name, updated_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           subject    = VALUES(subject),
           teacher_id = VALUES(teacher_id)`,
        [days[di], periods[pi], subjects[(di + pi) % subjects.length], tid,
         String((di % 3) + 7), ['A','B','C'][pi % 3], uid['a01'] || null]
      );
    }
  }
  console.log('✅ Timetable seeded');

  // ── 10. STUDENT RESULTS ──────────────────────────────────────────────────
  const [subRows] = await pool.query('SELECT id FROM subjects LIMIT 6');
  const [stuRows] = await pool.query('SELECT id FROM students');
  for (const stu of stuRows) {
    for (const sub of subRows) {
      for (const sem of ['sem1', 'sem2']) {
        const a  = Math.floor(Math.random() * 3) + 8;    // 8-10
        const cw = Math.floor(Math.random() * 3) + 8;    // 8-10
        const me = Math.floor(Math.random() * 8) + 22;   // 22-29
        const fe = Math.floor(Math.random() * 12) + 38;  // 38-49
        await pool.query(
          `INSERT INTO student_results (student_id, subject_id, semester, assignment, class_work, mid_exam, final_exam, grade_label, submitted_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             assignment = VALUES(assignment),
             class_work = VALUES(class_work),
             mid_exam   = VALUES(mid_exam),
             final_exam = VALUES(final_exam)`,
          [stu.id, sub.id, sem, a, cw, me, fe, 'A', uid['t01'] || null]
        );
      }
    }
  }
  console.log('✅ Student results seeded');

  // ── 11. DAILY TOPICS ─────────────────────────────────────────────────────
  const [tDbRows] = await pool.query('SELECT id, subject FROM teachers LIMIT 4');
  const topicData = [
    { title:'Quadratic Equations',    desc:'Introduced the quadratic formula and worked through examples.' },
    { title:'Cell Division — Mitosis',desc:'Explained the 4 phases of mitosis with diagrams.' },
    { title:'Argumentative Essay',    desc:'Introduced the structure of argumentative writing.' },
    { title:'Ottoman Empire Rise',    desc:'Discussed the founding of the Ottoman Empire.' },
  ];
  for (let i = 0; i < tDbRows.length; i++) {
    await pool.query(
      `INSERT INTO daily_topics (teacher_id, subject, date, title, description, submitted_at)
       VALUES (?, ?, CURDATE(), ?, ?, '08:45:00')
       ON DUPLICATE KEY UPDATE title = VALUES(title)`,
      [tDbRows[i].id, tDbRows[i].subject, topicData[i].title, topicData[i].desc]
    );
  }
  console.log('✅ Daily topics seeded');

  console.log('\n🎉 All seed data inserted successfully!');
  console.log('\n📋 Login credentials:');
  console.log('   owner01   / owner123');
  console.log('   mgr01     / manager123');
  console.log('   a01, a02  / pass01, pass02');
  console.log('   t01–t04   / pass01–pass04\n');
  process.exit(0);
}

seed().catch(e => {
  console.error('\n❌ Seed failed:', e.message);
  console.error(e);
  process.exit(1);
});
