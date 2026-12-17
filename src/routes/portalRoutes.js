const express = require('express');
const db = require('../db/mysqlClient');
const {
  COURSE_FEES,
  sanitizeString,
  sanitizeObject,
  isValidEmail,
  isValidMobile,
  isValidScore,
  calculateDaysInclusive
} = require('../utils/sanitize');
const {
  generateApplicationNumber,
  generateReceiptNumber,
  generateLeaveId
} = require('../utils/idGenerator');
const {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  requireAdmin
} = require('../utils/auth');

const router = express.Router();

// ---------- Public Health & Auth Endpoints ----------
router.get('/health', async (req, res) => {
  await db.checkMysqlReady();
  res.json({
    ok: true,
    database: db.getDatabaseMode(),
    databaseMessage: db.getDatabaseStatusMessage(),
    courses: COURSE_FEES
  });
});

router.post('/auth/register', async (req, res) => {
  try {
    const full_name = sanitizeString(req.body?.full_name, 120);
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = String(req.body?.password || '');
    const application_number = sanitizeString(req.body?.application_number || '', 40);

    if (!full_name || full_name.length < 2) {
      return res.status(400).json({ ok: false, error: 'Full name is required (min 2 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ ok: false, error: 'Please provide a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ ok: false, error: 'Password must be at least 6 characters long.' });
    }

    const existing = await db.getUserByEmail(email);
    if (existing) {
      return res.status(409).json({ ok: false, error: 'An account with this email already exists.' });
    }

    const created = await db.createUser({
      full_name,
      email,
      password_hash: hashPassword(password),
      role: 'student',
      application_number
    });

    const token = signToken({
      id: created.id,
      email: created.email,
      role: created.role,
      full_name: created.full_name,
      application_number: created.application_number || ''
    });

    res.status(201).json({
      ok: true,
      message: 'Account created successfully.',
      token,
      user: created
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Registration failed.' });
  }
});

router.post('/auth/login', async (req, res) => {
  try {
    const email = sanitizeString(req.body?.email, 120).toLowerCase();
    const password = String(req.body?.password || '');

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ ok: false, error: 'Email and password are required.' });
    }

    const user = await db.getUserByEmail(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ ok: false, error: 'Invalid email or password.' });
    }

    const safeUser = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      application_number: user.application_number || ''
    };

    const token = signToken(safeUser);
    res.json({
      ok: true,
      message: 'Signed in successfully.',
      token,
      user: safeUser
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Sign in failed.' });
  }
});

router.get('/auth/me', requireAuth, async (req, res) => {
  try {
    const user = await db.getUserById(req.user.id);
    if (!user) return res.status(404).json({ ok: false, error: 'User not found.' });
    res.json({ ok: true, user });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ---------- Protected Portal Endpoints ----------
router.get('/dashboard', requireAuth, async (req, res) => {
  try {
    const [admissions, payments, leaves] = await Promise.all([
      db.listAdmissions(),
      db.listFeePayments(),
      db.listLeaveApplications()
    ]);

    const totalFee = admissions.reduce((sum, a) => sum + Number(a.total_fee || 0), 0);
    const totalPaid = admissions.reduce((sum, a) => sum + Number(a.amount_paid || 0), 0);
    const totalPending = admissions.reduce((sum, a) => sum + Number(a.pending_fee || 0), 0);
    const pendingLeaves = leaves.filter((l) => l.status === 'Pending').length;
    const approvedAdmissions = admissions.filter((a) => a.status === 'Approved').length;

    res.json({
      ok: true,
      database: db.getDatabaseMode(),
      databaseMessage: db.getDatabaseStatusMessage(),
      summary: {
        totalAdmissions: admissions.length,
        approvedAdmissions,
        totalFee,
        totalPaid,
        totalPending,
        totalPaymentsCount: payments.length,
        totalLeaves: leaves.length,
        pendingLeaves
      },
      students: admissions,
      recentPayments: payments.slice(0, 5),
      recentLeaves: leaves.slice(0, 5)
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Failed to load dashboard' });
  }
});

router.get('/admissions', requireAuth, async (req, res) => {
  try {
    const admissions = await db.listAdmissions();
    res.json({ ok: true, data: admissions });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/admissions', requireAuth, async (req, res) => {
  try {
    const body = req.body || {};
    const student_name = sanitizeString(body.student_name, 120);
    const dob = sanitizeString(body.dob, 20);
    const gender = sanitizeString(body.gender, 20);
    const email = sanitizeString(body.email, 120);
    const mobile = sanitizeString(body.mobile, 15);
    const address = sanitizeString(body.address, 300);
    const emergency_contact = sanitizeString(body.emergency_contact || '', 15);
    const qualifying_exam = sanitizeString(body.qualifying_exam, 80);
    const score_value = sanitizeString(body.score_value, 20);
    const course = sanitizeString(body.course, 100);
    const study_mode = sanitizeString(body.study_mode, 20);
    const extra_details = sanitizeObject(body.extra_details);

    const errors = [];
    if (!student_name || student_name.length < 2) errors.push('Valid student name is required.');
    if (!dob || Number.isNaN(new Date(dob).getTime())) errors.push('Valid date of birth is required.');
    if (!['Male', 'Female', 'Other'].includes(gender)) errors.push('Valid gender selection is required.');
    if (!isValidEmail(email)) errors.push('Valid email address is required.');
    if (!isValidMobile(mobile)) errors.push('Valid 10-digit mobile number is required.');
    if (!address || address.length < 5) errors.push('Complete residential address is required.');
    if (!qualifying_exam) errors.push('Qualifying examination is required.');
    if (!isValidScore(score_value)) errors.push('Valid percentage or CGPA is required.');
    if (!COURSE_FEES[course]) errors.push('Please select a valid course.');
    if (!['Online', 'Offline'].includes(study_mode)) errors.push('Preferred mode must be Online or Offline.');

    if (errors.length > 0) {
      return res.status(400).json({ ok: false, error: errors.join(' ') });
    }

    const total_fee = COURSE_FEES[course];
    const application_number = generateApplicationNumber();

    const created = await db.createAdmission({
      application_number,
      student_name,
      dob,
      gender,
      email,
      mobile,
      address,
      emergency_contact,
      qualifying_exam,
      score_value,
      course,
      study_mode,
      extra_details,
      total_fee,
      amount_paid: 0,
      pending_fee: total_fee,
      status: 'Under Review'
    });

    await db.linkUserApplication(req.user.email, application_number);

    res.status(201).json({
      ok: true,
      message: 'Admission application submitted successfully.',
      data: created
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Failed to submit admission.' });
  }
});

router.patch('/admissions/:appNo/status', requireAuth, requireAdmin, async (req, res) => {
  try {
    const appNo = sanitizeString(req.params.appNo, 40);
    const status = sanitizeString(req.body?.status, 30);
    if (!['Under Review', 'Approved', 'Pending', 'Rejected'].includes(status)) {
      return res.status(400).json({ ok: false, error: 'Invalid admission status.' });
    }
    const updated = await db.updateAdmission(appNo, { status });
    if (!updated) return res.status(404).json({ ok: false, error: 'Application not found.' });
    res.json({ ok: true, message: `Admission ${appNo} marked as ${status}.`, data: updated });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.delete('/admissions/:appNo', requireAuth, requireAdmin, async (req, res) => {
  try {
    const appNo = sanitizeString(req.params.appNo, 40);
    const deleted = await db.deleteAdmission(appNo);
    if (!deleted) return res.status(404).json({ ok: false, error: 'Admission record not found.' });
    res.json({ ok: true, message: `Admission ${appNo} deleted.` });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.get('/fees', requireAuth, async (req, res) => {
  try {
    const appNo = req.query.appNo ? sanitizeString(req.query.appNo, 40) : null;
    const payments = await db.listFeePayments(appNo);
    res.json({ ok: true, data: payments });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/fees/pay', requireAuth, async (req, res) => {
  try {
    const application_number = sanitizeString(req.body?.application_number, 40);
    const payment_method = sanitizeString(req.body?.payment_method, 50);
    const amount = Number(req.body?.amount);

    if (!application_number) {
      return res.status(400).json({ ok: false, error: 'Student application number is required.' });
    }
    if (!['UPI', 'Credit / Debit Card', 'Net Banking', 'Demand Draft'].includes(payment_method)) {
      return res.status(400).json({ ok: false, error: 'Please select a valid payment method.' });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ ok: false, error: 'Payment amount must be greater than zero.' });
    }

    const student = await db.getAdmissionByAppNo(application_number);
    if (!student) {
      return res.status(404).json({ ok: false, error: 'Student record not found.' });
    }

    const currentPending = Number(student.pending_fee);
    if (currentPending <= 0) {
      return res.status(400).json({ ok: false, error: 'All fees are already paid for this student.' });
    }
    if (amount > currentPending) {
      return res.status(400).json({
        ok: false,
        error: `Payment amount cannot exceed pending fee (₹${currentPending.toLocaleString('en-IN')}).`
      });
    }

    const newPaid = Number(student.amount_paid) + amount;
    const remaining_fee = Number(student.total_fee) - newPaid;
    const receipt_number = generateReceiptNumber();

    const paymentRecord = await db.createFeePayment({
      receipt_number,
      application_number,
      student_name: student.student_name,
      course: student.course,
      amount,
      payment_method,
      remaining_fee,
      status: 'Completed'
    });

    const updatedStudent = await db.updateAdmission(application_number, {
      amount_paid: newPaid,
      pending_fee: remaining_fee
    });

    res.status(201).json({
      ok: true,
      message: 'Fee payment processed and receipt generated.',
      receipt: paymentRecord,
      student: updatedStudent
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Payment processing failed.' });
  }
});

router.get('/leaves', requireAuth, async (req, res) => {
  try {
    const appNo = req.query.appNo ? sanitizeString(req.query.appNo, 40) : null;
    const leaves = await db.listLeaveApplications(appNo);
    res.json({ ok: true, data: leaves });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.post('/leaves', requireAuth, async (req, res) => {
  try {
    const application_number = sanitizeString(req.body?.application_number, 40);
    const leave_type = sanitizeString(req.body?.leave_type, 60);
    const start_date = sanitizeString(req.body?.start_date, 20);
    const end_date = sanitizeString(req.body?.end_date, 20);
    const reason = sanitizeString(req.body?.reason, 500);

    if (!application_number) {
      return res.status(400).json({ ok: false, error: 'Please select a student.' });
    }
    if (!['Medical Leave', 'Casual Leave', 'Academic / On-Duty', 'Emergency Leave'].includes(leave_type)) {
      return res.status(400).json({ ok: false, error: 'Valid leave type is required.' });
    }
    const total_days = calculateDaysInclusive(start_date, end_date);
    if (total_days < 1) {
      return res.status(400).json({ ok: false, error: 'End date cannot be earlier than start date.' });
    }
    if (!reason || reason.length < 5) {
      return res.status(400).json({ ok: false, error: 'Please provide a valid reason (min 5 characters).' });
    }

    const student = await db.getAdmissionByAppNo(application_number);
    if (!student) {
      return res.status(404).json({ ok: false, error: 'Student record not found.' });
    }

    const leave_id = generateLeaveId();
    const created = await db.createLeaveApplication({
      leave_id,
      application_number,
      student_name: student.student_name,
      course: student.course,
      leave_type,
      start_date,
      end_date,
      total_days,
      reason,
      status: 'Pending'
    });

    res.status(201).json({
      ok: true,
      message: 'Leave application submitted successfully.',
      data: created
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Leave submission failed.' });
  }
});

router.patch('/leaves/:leaveId/status', requireAuth, requireAdmin, async (req, res) => {
  try {
    const leaveId = sanitizeString(req.params.leaveId, 40);
    const status = sanitizeString(req.body?.status, 30);
    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ ok: false, error: 'Invalid leave status.' });
    }
    const updated = await db.updateLeaveStatus(leaveId, status);
    if (!updated) return res.status(404).json({ ok: false, error: 'Leave record not found.' });
    res.json({ ok: true, message: `Leave ${leaveId} marked as ${status}.`, data: updated });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.delete('/leaves/:leaveId', requireAuth, async (req, res) => {
  try {
    const leaveId = sanitizeString(req.params.leaveId, 40);
    const deleted = await db.deleteLeaveApplication(leaveId);
    if (!deleted) return res.status(404).json({ ok: false, error: 'Leave record not found.' });
    res.json({ ok: true, message: `Leave application ${leaveId} removed.` });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.get('/profile/:appNo', requireAuth, async (req, res) => {
  try {
    const appNo = sanitizeString(req.params.appNo, 40);
    const student = await db.getAdmissionByAppNo(appNo);
    if (!student) return res.status(404).json({ ok: false, error: 'Student profile not found.' });
    res.json({ ok: true, data: student });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.put('/profile/:appNo', requireAuth, async (req, res) => {
  try {
    const appNo = sanitizeString(req.params.appNo, 40);
    const email = sanitizeString(req.body?.email, 120);
    const mobile = sanitizeString(req.body?.mobile, 15);
    const address = sanitizeString(req.body?.address, 300);
    const emergency_contact = sanitizeString(req.body?.emergency_contact || '', 15);
    const study_mode = sanitizeString(req.body?.study_mode, 20);

    const errors = [];
    if (!isValidEmail(email)) errors.push('Valid email address is required.');
    if (!isValidMobile(mobile)) errors.push('Valid 10-digit mobile number is required.');
    if (!address || address.length < 5) errors.push('Valid residential address is required.');
    if (emergency_contact && !isValidMobile(emergency_contact)) {
      errors.push('Emergency contact must be a valid 10-digit number.');
    }
    if (!['Online', 'Offline'].includes(study_mode)) {
      errors.push('Study mode must be Online or Offline.');
    }

    if (errors.length > 0) {
      return res.status(400).json({ ok: false, error: errors.join(' ') });
    }

    const updated = await db.updateAdmission(appNo, {
      email,
      mobile,
      address,
      emergency_contact,
      study_mode
    });

    if (!updated) return res.status(404).json({ ok: false, error: 'Student profile not found.' });
    res.json({ ok: true, message: 'Student profile updated successfully.', data: updated });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || 'Failed to update profile.' });
  }
});

router.get('/status', requireAuth, async (req, res) => {
  try {
    const [admissions, payments, leaves] = await Promise.all([
      db.listAdmissions(),
      db.listFeePayments(),
      db.listLeaveApplications()
    ]);
    res.json({ ok: true, admissions, payments, leaves });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ---------- Admin Panel Endpoints ----------
router.get('/admin/overview', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [admissions, payments, leaves, users] = await Promise.all([
      db.listAdmissions(),
      db.listFeePayments(),
      db.listLeaveApplications(),
      db.listUsers()
    ]);

    const metrics = {
      totalStudents: admissions.length,
      pendingAdmissions: admissions.filter((a) => a.status === 'Under Review' || a.status === 'Pending').length,
      approvedAdmissions: admissions.filter((a) => a.status === 'Approved').length,
      totalCollected: admissions.reduce((sum, a) => sum + Number(a.amount_paid || 0), 0),
      totalPendingFee: admissions.reduce((sum, a) => sum + Number(a.pending_fee || 0), 0),
      pendingLeaves: leaves.filter((l) => l.status === 'Pending').length,
      totalUsers: users.length
    };

    res.json({ ok: true, metrics, admissions, payments, leaves, users });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

router.patch('/admin/users/:id/role', requireAuth, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const role = sanitizeString(req.body?.role, 20);
    if (!['student', 'admin'].includes(role)) {
      return res.status(400).json({ ok: false, error: 'Role must be student or admin.' });
    }
    if (Number(req.user.id) === id && role !== 'admin') {
      return res.status(400).json({ ok: false, error: 'You cannot demote your own active admin session.' });
    }
    const updated = await db.updateUserRole(id, role);
    if (!updated) return res.status(404).json({ ok: false, error: 'User not found.' });
    res.json({ ok: true, message: `User role updated to ${role}.`, user: updated });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
