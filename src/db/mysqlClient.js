const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  database: process.env.MYSQL_DB || 'jit_college_portal',
  user: process.env.MYSQL_USER || 'jit_user',
  password: process.env.MYSQL_PASS || 'jit_pass123',
  ssl: process.env.MYSQL_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  allowPublicKeyRetrieval: true,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 2000
});

let mysqlReady = false;
let mysqlStatusMessage = 'Local Store Ready';

const DEMO_USERS = [
  [
    'Dr. Meera Kulkarni (Admin)',
    'admin@jyothyit.ac.in',
    'b4212aa15f861d8e0b2e6412321899a1:8635665435fcf5de7f226ddd81a550470d09e14d688a492a312417d8f9d0d5ec1a467a06af29fac93c5f83fb372f695a4db37fe47c0c056c0e0b24620df67311',
    'admin',
    ''
  ],
  [
    'Aarav Sharma',
    'aarav.sharma@jyothyit.ac.in',
    'd06c4a0a11b208f1747b0519621a4b21:8d3415d7bedc82e7d0e8a40017df12c8efcc57bdff6a9a07a8fa3b122582a9dc371624d658ab8972df287a6f48fc03c74f215e8c7e64f3ff5334f26911dda8af',
    'student',
    'ADM-2026-1001'
  ]
];

async function checkMysqlReady() {
  try {
    await pool.query('SELECT 1');
    for (const u of DEMO_USERS) {
      await pool.execute(
        'INSERT IGNORE INTO PortalUsers (full_name, email, password_hash, role, application_number) VALUES (?, ?, ?, ?, ?)',
        u
      );
    }
    mysqlReady = true;
    mysqlStatusMessage = 'MySQL Connected';
    return true;
  } catch (err) {
    mysqlReady = false;
    mysqlStatusMessage = 'MySQL unavailable';
    throw new Error(`MySQL is required but unavailable: ${err.message}`);
  }
}

function requireMysql() {
  if (!mysqlReady) {
    throw new Error('MySQL is required but is not connected.');
  }
}

function getDatabaseMode() {
  return mysqlReady ? 'mysql' : 'local';
}

function getDatabaseStatusMessage() {
  return mysqlStatusMessage;
}

function parseExtraDetails(val) {
  if (!val) return {};
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return {};
  }
}

// ---------- PortalUsers ----------
async function listUsers() {
  requireMysql();
  const [rows] = await pool.query(
    'SELECT id, full_name, email, role, application_number, created_at FROM PortalUsers ORDER BY created_at DESC'
  );
  return rows;
}

async function getUserByEmail(email) {
  requireMysql();
  const normalized = String(email || '').trim().toLowerCase();
  const [rows] = await pool.execute('SELECT * FROM PortalUsers WHERE email = ? LIMIT 1', [normalized]);
  return rows[0] || null;
}

async function getUserById(id) {
  requireMysql();
  const [rows] = await pool.execute(
    'SELECT id, full_name, email, role, application_number, created_at FROM PortalUsers WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] || null;
}

async function createUser(record) {
  requireMysql();
  const [result] = await pool.execute(
    'INSERT INTO PortalUsers (full_name, email, password_hash, role, application_number) VALUES (?, ?, ?, ?, ?)',
    [
      record.full_name,
      record.email,
      record.password_hash,
      record.role || 'student',
      record.application_number || ''
    ]
  );
  return getUserById(result.insertId);
}

async function updateUserRole(id, role) {
  requireMysql();
  await pool.execute('UPDATE PortalUsers SET role = ? WHERE id = ?', [role, id]);
  return getUserById(id);
}

async function linkUserApplication(email, applicationNumber) {
  requireMysql();
  const normalized = String(email || '').trim().toLowerCase();
  await pool.execute(
    "UPDATE PortalUsers SET application_number = ? WHERE email = ? AND (application_number IS NULL OR application_number = '')",
    [applicationNumber, normalized]
  );
}

// ---------- Students + StudentProfiles + Admissions ----------
const ADMISSION_SELECT = `
  SELECT s.application_number, s.student_name, DATE_FORMAT(s.dob, '%Y-%m-%d') AS dob,
         s.gender, s.course, s.study_mode,
         p.email, p.mobile, p.address, p.emergency_contact, p.qualifying_exam, p.score_value, p.extra_details,
         a.total_fee, a.amount_paid, a.pending_fee, a.status, a.created_at, a.updated_at
  FROM Students s
  INNER JOIN StudentProfiles p ON s.application_number = p.application_number
  INNER JOIN Admissions a ON s.application_number = a.application_number
`;

async function listAdmissions() {
  requireMysql();
  const [rows] = await pool.query(`${ADMISSION_SELECT} ORDER BY a.created_at DESC`);
  return rows.map((r) => ({
    ...r,
    total_fee: Number(r.total_fee),
    amount_paid: Number(r.amount_paid),
    pending_fee: Number(r.pending_fee),
    extra_details: parseExtraDetails(r.extra_details)
  }));
}

async function getAdmissionByAppNo(appNo) {
  requireMysql();
  const [rows] = await pool.execute(`${ADMISSION_SELECT} WHERE s.application_number = ? LIMIT 1`, [appNo]);
  if (!rows[0]) return null;
  const r = rows[0];
  return {
    ...r,
    total_fee: Number(r.total_fee),
    amount_paid: Number(r.amount_paid),
    pending_fee: Number(r.pending_fee),
    extra_details: parseExtraDetails(r.extra_details)
  };
}

async function createAdmission(record) {
  requireMysql();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.execute(
      'INSERT INTO Students (application_number, student_name, dob, gender, course, study_mode) VALUES (?, ?, ?, ?, ?, ?)',
      [
        record.application_number,
        record.student_name,
        record.dob,
        record.gender,
        record.course,
        record.study_mode
      ]
    );
    await conn.execute(
      'INSERT INTO StudentProfiles (application_number, email, mobile, address, emergency_contact, qualifying_exam, score_value, extra_details) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [
        record.application_number,
        record.email,
        record.mobile,
        record.address,
        record.emergency_contact || '',
        record.qualifying_exam,
        record.score_value,
        JSON.stringify(record.extra_details || {})
      ]
    );
    await conn.execute(
      'INSERT INTO Admissions (application_number, total_fee, amount_paid, pending_fee, status) VALUES (?, ?, ?, ?, ?)',
      [
        record.application_number,
        record.total_fee,
        record.amount_paid || 0,
        record.pending_fee,
        record.status || 'Under Review'
      ]
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return getAdmissionByAppNo(record.application_number);
}

async function updateAdmission(appNo, updates) {
  requireMysql();
  const existing = await getAdmissionByAppNo(appNo);
  if (!existing) return null;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (updates.study_mode !== undefined) {
      await conn.execute('UPDATE Students SET study_mode = ? WHERE application_number = ?', [
        updates.study_mode,
        appNo
      ]);
    }
    if (
      updates.email !== undefined ||
      updates.mobile !== undefined ||
      updates.address !== undefined ||
      updates.emergency_contact !== undefined
    ) {
      await conn.execute(
        'UPDATE StudentProfiles SET email = ?, mobile = ?, address = ?, emergency_contact = ? WHERE application_number = ?',
        [
          updates.email ?? existing.email,
          updates.mobile ?? existing.mobile,
          updates.address ?? existing.address,
          updates.emergency_contact ?? existing.emergency_contact,
          appNo
        ]
      );
    }
    if (
      updates.amount_paid !== undefined ||
      updates.pending_fee !== undefined ||
      updates.status !== undefined
    ) {
      await conn.execute(
        'UPDATE Admissions SET amount_paid = ?, pending_fee = ?, status = ? WHERE application_number = ?',
        [
          updates.amount_paid ?? existing.amount_paid,
          updates.pending_fee ?? existing.pending_fee,
          updates.status ?? existing.status,
          appNo
        ]
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  return getAdmissionByAppNo(appNo);
}

async function deleteAdmission(appNo) {
  requireMysql();
  const existing = await getAdmissionByAppNo(appNo);
  if (!existing) return null;
  await pool.execute('DELETE FROM Students WHERE application_number = ?', [appNo]);
  return existing;
}

// ---------- FeePayments ----------
async function listFeePayments(appNo = null) {
  requireMysql();
  const [rows] = appNo
    ? await pool.execute('SELECT * FROM FeePayments WHERE application_number = ? ORDER BY paid_at DESC', [appNo])
    : await pool.query('SELECT * FROM FeePayments ORDER BY paid_at DESC');
  return rows.map((r) => ({
    ...r,
    amount: Number(r.amount),
    remaining_fee: Number(r.remaining_fee)
  }));
}

async function createFeePayment(record) {
  requireMysql();
  await pool.execute(
    'INSERT INTO FeePayments (receipt_number, application_number, student_name, course, amount, payment_method, remaining_fee, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [
      record.receipt_number,
      record.application_number,
      record.student_name,
      record.course,
      record.amount,
      record.payment_method,
      record.remaining_fee,
      record.status || 'Completed'
    ]
  );
  const [rows] = await pool.execute('SELECT * FROM FeePayments WHERE receipt_number = ? LIMIT 1', [
    record.receipt_number
  ]);
  const r = rows[0];
  return { ...r, amount: Number(r.amount), remaining_fee: Number(r.remaining_fee) };
}

// ---------- LeaveApplications ----------
async function listLeaveApplications(appNo = null) {
  requireMysql();
  const baseSql = `
    SELECT id, leave_id, application_number, student_name, course, leave_type,
           DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
           DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
           total_days, reason, status, created_at
    FROM LeaveApplications
  `;
  const [rows] = appNo
    ? await pool.execute(`${baseSql} WHERE application_number = ? ORDER BY created_at DESC`, [appNo])
    : await pool.query(`${baseSql} ORDER BY created_at DESC`);
  return rows;
}

async function createLeaveApplication(record) {
  requireMysql();
  await pool.execute(
    'INSERT INTO LeaveApplications (leave_id, application_number, student_name, course, leave_type, start_date, end_date, total_days, reason, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      record.leave_id,
      record.application_number,
      record.student_name,
      record.course,
      record.leave_type,
      record.start_date,
      record.end_date,
      record.total_days,
      record.reason,
      record.status || 'Pending'
    ]
  );
  const [rows] = await pool.execute(
    `SELECT id, leave_id, application_number, student_name, course, leave_type,
            DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
            total_days, reason, status, created_at
     FROM LeaveApplications WHERE leave_id = ? LIMIT 1`,
    [record.leave_id]
  );
  return rows[0];
}

async function updateLeaveStatus(leaveId, status) {
  requireMysql();
  await pool.execute('UPDATE LeaveApplications SET status = ? WHERE leave_id = ?', [status, leaveId]);
  const [rows] = await pool.execute(
    `SELECT id, leave_id, application_number, student_name, course, leave_type,
            DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
            total_days, reason, status, created_at
     FROM LeaveApplications WHERE leave_id = ? LIMIT 1`,
    [leaveId]
  );
  return rows[0] || null;
}

async function deleteLeaveApplication(leaveId) {
  requireMysql();
  const [rows] = await pool.execute('SELECT * FROM LeaveApplications WHERE leave_id = ? LIMIT 1', [leaveId]);
  if (!rows[0]) return null;
  await pool.execute('DELETE FROM LeaveApplications WHERE leave_id = ?', [leaveId]);
  return rows[0];
}

module.exports = {
  checkMysqlReady,
  getDatabaseMode,
  getDatabaseStatusMessage,
  listUsers,
  getUserByEmail,
  getUserById,
  createUser,
  updateUserRole,
  linkUserApplication,
  listAdmissions,
  getAdmissionByAppNo,
  createAdmission,
  updateAdmission,
  deleteAdmission,
  listFeePayments,
  createFeePayment,
  listLeaveApplications,
  createLeaveApplication,
  updateLeaveStatus,
  deleteLeaveApplication
};
