const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'portal-db.json');

function createInitialData() {
  const now = new Date().toISOString();
  return {
    nextUserId: 3,
    nextPaymentId: 3,
    nextLeaveId: 3,
    users: [
      {
        id: 1,
        full_name: 'Dr. Meera Kulkarni (Admin)',
        email: 'admin@jyothyit.ac.in',
        password_hash:
          'b4212aa15f861d8e0b2e6412321899a1:8635665435fcf5de7f226ddd81a550470d09e14d688a492a312417d8f9d0d5ec1a467a06af29fac93c5f83fb372f695a4db37fe47c0c056c0e0b24620df67311',
        role: 'admin',
        application_number: '',
        created_at: now
      },
      {
        id: 2,
        full_name: 'Aarav Sharma',
        email: 'aarav.sharma@jyothyit.ac.in',
        password_hash:
          'd06c4a0a11b208f1747b0519621a4b21:8d3415d7bedc82e7d0e8a40017df12c8efcc57bdff6a9a07a8fa3b122582a9dc371624d658ab8972df287a6f48fc03c74f215e8c7e64f3ff5334f26911dda8af',
        role: 'student',
        application_number: 'ADM-2026-1001',
        created_at: now
      }
    ],
    admissions: [
      {
        application_number: 'ADM-2026-1001',
        student_name: 'Aarav Sharma',
        dob: '2005-08-14',
        gender: 'Male',
        course: 'B.Tech Computer Science',
        study_mode: 'Offline',
        email: 'aarav.sharma@jyothyit.ac.in',
        mobile: '9876543210',
        address: '42 Residency Road, Bengaluru, Karnataka 560025',
        emergency_contact: '9876501234',
        qualifying_exam: '10+2 / HSC',
        score_value: '91.4%',
        extra_details: {
          stream: 'Science (PCM)',
          board: 'CBSE',
          labTrack: 'AI & Systems'
        },
        total_fee: 120000,
        amount_paid: 45000,
        pending_fee: 75000,
        status: 'Approved',
        created_at: now,
        updated_at: now
      },
      {
        application_number: 'ADM-2026-1002',
        student_name: 'Ananya Deshmukh',
        dob: '2005-11-02',
        gender: 'Female',
        course: 'B.Tech Data Science',
        study_mode: 'Offline',
        email: 'ananya.d@jyothyit.ac.in',
        mobile: '9845123456',
        address: '18 Indiranagar 100ft Road, Bengaluru 560038',
        emergency_contact: '9845009876',
        qualifying_exam: '10+2 / HSC',
        score_value: '94.2%',
        extra_details: {
          stream: 'Science (PCM)',
          board: 'ICSE',
          labTrack: 'ML & Analytics'
        },
        total_fee: 125000,
        amount_paid: 65000,
        pending_fee: 60000,
        status: 'Under Review',
        created_at: now,
        updated_at: now
      }
    ],
    payments: [
      {
        id: 1,
        receipt_number: 'RCP-2026-4001',
        application_number: 'ADM-2026-1001',
        student_name: 'Aarav Sharma',
        course: 'B.Tech Computer Science',
        amount: 45000,
        payment_method: 'UPI',
        remaining_fee: 75000,
        status: 'Completed',
        paid_at: now
      },
      {
        id: 2,
        receipt_number: 'RCP-2026-4002',
        application_number: 'ADM-2026-1002',
        student_name: 'Ananya Deshmukh',
        course: 'B.Tech Data Science',
        amount: 65000,
        payment_method: 'NetBanking',
        remaining_fee: 60000,
        status: 'Completed',
        paid_at: now
      }
    ],
    leaves: [
      {
        id: 1,
        leave_id: 'LVE-2026-7001',
        application_number: 'ADM-2026-1001',
        student_name: 'Aarav Sharma',
        course: 'B.Tech Computer Science',
        leave_type: 'Academic / On-Duty',
        start_date: '2026-12-14',
        end_date: '2026-12-16',
        total_days: 3,
        reason: 'Participating in Inter-University Hackathon Finals at IIT Madras.',
        status: 'Approved',
        created_at: now
      },
      {
        id: 2,
        leave_id: 'LVE-2026-7002',
        application_number: 'ADM-2026-1002',
        student_name: 'Ananya Deshmukh',
        course: 'B.Tech Data Science',
        leave_type: 'Medical Leave',
        start_date: '2026-12-18',
        end_date: '2026-12-19',
        total_days: 2,
        reason: 'Recovering from seasonal viral fever with physician certificate.',
        status: 'Pending',
        created_at: now
      }
    ]
  };
}

function loadDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialData();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    const initial = createInitialData();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

function saveDb(db) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function stripPassword(user) {
  if (!user) return null;
  const { password_hash, ...safe } = user;
  return safe;
}

async function listUsers() {
  const db = loadDb();
  return [...db.users]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map(stripPassword);
}

async function getUserByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  const db = loadDb();
  return db.users.find((u) => u.email.toLowerCase() === normalized) || null;
}

async function getUserById(id) {
  const db = loadDb();
  const user = db.users.find((u) => Number(u.id) === Number(id));
  return stripPassword(user);
}

async function createUser(record) {
  const db = loadDb();
  const newUser = {
    id: db.nextUserId++,
    full_name: record.full_name,
    email: String(record.email || '').trim().toLowerCase(),
    password_hash: record.password_hash,
    role: record.role || 'student',
    application_number: record.application_number || '',
    created_at: new Date().toISOString()
  };
  db.users.push(newUser);
  saveDb(db);
  return stripPassword(newUser);
}

async function updateUserRole(id, role) {
  const db = loadDb();
  const user = db.users.find((u) => Number(u.id) === Number(id));
  if (!user) return null;
  user.role = role;
  saveDb(db);
  return stripPassword(user);
}

async function linkUserApplication(email, applicationNumber) {
  const normalized = String(email || '').trim().toLowerCase();
  const db = loadDb();
  const user = db.users.find((u) => u.email.toLowerCase() === normalized);
  if (user && !user.application_number) {
    user.application_number = applicationNumber;
    saveDb(db);
  }
}

async function listAdmissions() {
  const db = loadDb();
  return [...db.admissions].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

async function getAdmissionByAppNo(appNo) {
  const db = loadDb();
  return db.admissions.find((a) => a.application_number === appNo) || null;
}

async function createAdmission(record) {
  const db = loadDb();
  const now = new Date().toISOString();
  const newAdmission = {
    application_number: record.application_number,
    student_name: record.student_name,
    dob: record.dob,
    gender: record.gender,
    course: record.course,
    study_mode: record.study_mode || 'Offline',
    email: record.email,
    mobile: record.mobile,
    address: record.address,
    emergency_contact: record.emergency_contact || '',
    qualifying_exam: record.qualifying_exam,
    score_value: record.score_value,
    extra_details: record.extra_details || {},
    total_fee: Number(record.total_fee || 0),
    amount_paid: Number(record.amount_paid || 0),
    pending_fee: Number(record.pending_fee || 0),
    status: record.status || 'Under Review',
    created_at: now,
    updated_at: now
  };
  db.admissions.push(newAdmission);
  saveDb(db);
  return newAdmission;
}

async function updateAdmission(appNo, updates) {
  const db = loadDb();
  const idx = db.admissions.findIndex((a) => a.application_number === appNo);
  if (idx === -1) return null;
  const existing = db.admissions[idx];
  const updated = {
    ...existing,
    study_mode: updates.study_mode !== undefined ? updates.study_mode : existing.study_mode,
    email: updates.email !== undefined ? updates.email : existing.email,
    mobile: updates.mobile !== undefined ? updates.mobile : existing.mobile,
    address: updates.address !== undefined ? updates.address : existing.address,
    emergency_contact:
      updates.emergency_contact !== undefined ? updates.emergency_contact : existing.emergency_contact,
    amount_paid: updates.amount_paid !== undefined ? Number(updates.amount_paid) : existing.amount_paid,
    pending_fee: updates.pending_fee !== undefined ? Number(updates.pending_fee) : existing.pending_fee,
    status: updates.status !== undefined ? updates.status : existing.status,
    updated_at: new Date().toISOString()
  };
  db.admissions[idx] = updated;
  saveDb(db);
  return updated;
}

async function deleteAdmission(appNo) {
  const db = loadDb();
  const idx = db.admissions.findIndex((a) => a.application_number === appNo);
  if (idx === -1) return null;
  const [removed] = db.admissions.splice(idx, 1);
  db.payments = db.payments.filter((p) => p.application_number !== appNo);
  db.leaves = db.leaves.filter((l) => l.application_number !== appNo);
  saveDb(db);
  return removed;
}

async function listFeePayments(appNo = null) {
  const db = loadDb();
  const list = appNo ? db.payments.filter((p) => p.application_number === appNo) : db.payments;
  return [...list].sort((a, b) => new Date(b.paid_at) - new Date(a.paid_at));
}

async function createFeePayment(record) {
  const db = loadDb();
  const payment = {
    id: db.nextPaymentId++,
    receipt_number: record.receipt_number,
    application_number: record.application_number,
    student_name: record.student_name,
    course: record.course,
    amount: Number(record.amount),
    payment_method: record.payment_method,
    remaining_fee: Number(record.remaining_fee),
    status: record.status || 'Completed',
    paid_at: new Date().toISOString()
  };
  db.payments.push(payment);
  saveDb(db);
  return payment;
}

async function listLeaveApplications(appNo = null) {
  const db = loadDb();
  const list = appNo ? db.leaves.filter((l) => l.application_number === appNo) : db.leaves;
  return [...list].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

async function createLeaveApplication(record) {
  const db = loadDb();
  const leave = {
    id: db.nextLeaveId++,
    leave_id: record.leave_id,
    application_number: record.application_number,
    student_name: record.student_name,
    course: record.course,
    leave_type: record.leave_type,
    start_date: record.start_date,
    end_date: record.end_date,
    total_days: Number(record.total_days),
    reason: record.reason,
    status: record.status || 'Pending',
    created_at: new Date().toISOString()
  };
  db.leaves.push(leave);
  saveDb(db);
  return leave;
}

async function updateLeaveStatus(leaveId, status) {
  const db = loadDb();
  const leave = db.leaves.find((l) => l.leave_id === leaveId);
  if (!leave) return null;
  leave.status = status;
  saveDb(db);
  return leave;
}

async function deleteLeaveApplication(leaveId) {
  const db = loadDb();
  const idx = db.leaves.findIndex((l) => l.leave_id === leaveId);
  if (idx === -1) return null;
  const [removed] = db.leaves.splice(idx, 1);
  saveDb(db);
  return removed;
}

module.exports = {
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
