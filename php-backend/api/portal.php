<?php
/**
 * Integrated College Management Portal - PHP REST API (PDO + MySQL)
 * Implements SELECT, INSERT, UPDATE, and DELETE with Prepared Statements.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/db.php';

const COURSE_FEES = [
    'B.Tech Computer Science'       => 120000,
    'B.Tech Electronics & Comm.'    => 110000,
    'BCA (Computer Applications)'   => 75000,
    'MCA (Master of Computer App.)' => 95000,
    'B.Sc Information Technology'   => 68000,
    'MBA (Tech Management)'         => 135000,
];

function sanitize(string $val, int $maxLen = 500): string {
    $clean = htmlspecialchars(trim($val), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    return mb_substr($clean, 0, $maxLen);
}

function respond(array $payload, int $status = 200): void {
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

function readJsonBody(): array {
    $raw = file_get_contents('php://input');
    $decoded = json_decode($raw ?: '{}', true);
    return is_array($decoded) ? $decoded : [];
}

function fetchAllStudentRecords(PDO $pdo): array {
    $sql = "SELECT s.application_number, s.student_name, s.dob, s.gender, s.course, s.study_mode,
                   p.email, p.mobile, p.address, p.emergency_contact, p.qualifying_exam, p.score_value, p.extra_details,
                   a.total_fee, a.amount_paid, a.pending_fee, a.status, a.created_at, a.updated_at
            FROM Students s
            INNER JOIN StudentProfiles p ON s.application_number = p.application_number
            INNER JOIN Admissions a ON s.application_number = a.application_number
            ORDER BY a.created_at DESC";
    $rows = $pdo->query($sql)->fetchAll();
    foreach ($rows as &$r) {
        $r['extra_details'] = $r['extra_details'] ? json_decode($r['extra_details'], true) : [];
    }
    return $rows;
}

try {
    $pdo = getDbConnection();
    $action = $_GET['action'] ?? '';
    $method = $_SERVER['REQUEST_METHOD'];

    // 1. Health Check
    if ($action === 'health' && $method === 'GET') {
        respond(['ok' => true, 'database' => 'mysql-pdo', 'courses' => COURSE_FEES]);
    }

    // 2. Register (Create Account)
    if ($action === 'register' && $method === 'POST') {
        $body = readJsonBody();
        $name  = sanitize((string)($body['full_name'] ?? ''), 120);
        $email = strtolower(sanitize((string)($body['email'] ?? ''), 120));
        $pass  = (string)($body['password'] ?? '');
        $appNo = sanitize((string)($body['application_number'] ?? ''), 40);

        if (mb_strlen($name) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($pass) < 6) {
            respond(['ok' => false, 'error' => 'Valid name, email, and password (min 6 chars) are required.'], 400);
        }

        $stmt = $pdo->prepare('SELECT id FROM PortalUsers WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        if ($stmt->fetch()) {
            respond(['ok' => false, 'error' => 'An account with this email already exists.'], 409);
        }

        $hash = password_hash($pass, PASSWORD_DEFAULT);
        $ins = $pdo->prepare('INSERT INTO PortalUsers (full_name, email, password_hash, role, application_number) VALUES (?, ?, ?, ?, ?)');
        $ins->execute([$name, $email, $hash, 'student', $appNo]);

        respond([
            'ok' => true,
            'message' => 'Account created successfully.',
            'user' => [
                'id' => (int)$pdo->lastInsertId(),
                'full_name' => $name,
                'email' => $email,
                'role' => 'student',
                'application_number' => $appNo,
            ],
        ], 201);
    }

    // 3. Login
    if ($action === 'login' && $method === 'POST') {
        $body = readJsonBody();
        $email = strtolower(sanitize((string)($body['email'] ?? ''), 120));
        $pass  = (string)($body['password'] ?? '');

        $stmt = $pdo->prepare('SELECT * FROM PortalUsers WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $user = $stmt->fetch();
        if (!$user || !password_verify($pass, $user['password_hash'])) {
            respond(['ok' => false, 'error' => 'Invalid email or password.'], 401);
        }

        unset($user['password_hash']);
        respond(['ok' => true, 'message' => 'Signed in successfully.', 'user' => $user]);
    }

    // 4. Dashboard & Status (SELECT)
    if ($action === 'status' && $method === 'GET') {
        $admissions = fetchAllStudentRecords($pdo);
        $payments = $pdo->query('SELECT * FROM FeePayments ORDER BY paid_at DESC')->fetchAll();
        $leaves   = $pdo->query('SELECT * FROM LeaveApplications ORDER BY created_at DESC')->fetchAll();
        respond(['ok' => true, 'admissions' => $admissions, 'payments' => $payments, 'leaves' => $leaves]);
    }

    // 5. Submit Admission (INSERT across Students, StudentProfiles, Admissions)
    if ($action === 'admission_create' && $method === 'POST') {
        $body = readJsonBody();
        $name   = sanitize((string)($body['student_name'] ?? ''), 120);
        $dob    = sanitize((string)($body['dob'] ?? ''), 20);
        $gender = sanitize((string)($body['gender'] ?? ''), 20);
        $email  = sanitize((string)($body['email'] ?? ''), 120);
        $mobile = sanitize((string)($body['mobile'] ?? ''), 15);
        $addr   = sanitize((string)($body['address'] ?? ''), 300);
        $exam   = sanitize((string)($body['qualifying_exam'] ?? ''), 80);
        $score  = sanitize((string)($body['score_value'] ?? ''), 20);
        $course = sanitize((string)($body['course'] ?? ''), 100);
        $mode   = sanitize((string)($body['study_mode'] ?? ''), 20);
        $extra  = json_encode($body['extra_details'] ?? []);

        if (mb_strlen($name) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^\d{10}$/', $mobile) || !isset(COURSE_FEES[$course])) {
            respond(['ok' => false, 'error' => 'Please provide valid student, contact, and course details.'], 400);
        }

        $appNo = 'ADM-' . date('Y') . '-' . random_int(1000, 9999);
        $totalFee = COURSE_FEES[$course];

        $pdo->beginTransaction();
        $pdo->prepare('INSERT INTO Students (application_number, student_name, dob, gender, course, study_mode) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$appNo, $name, $dob, $gender, $course, $mode]);

        $pdo->prepare('INSERT INTO StudentProfiles (application_number, email, mobile, address, qualifying_exam, score_value, extra_details) VALUES (?, ?, ?, ?, ?, ?, ?)')
            ->execute([$appNo, $email, $mobile, $addr, $exam, $score, $extra]);

        $pdo->prepare('INSERT INTO Admissions (application_number, total_fee, amount_paid, pending_fee, status) VALUES (?, ?, 0, ?, ?)')
            ->execute([$appNo, $totalFee, $totalFee, 'Under Review']);
        $pdo->commit();

        respond(['ok' => true, 'message' => 'Admission submitted.', 'application_number' => $appNo], 201);
    }

    // 6. Fee Payment (INSERT FeePayments + UPDATE Admissions)
    if ($action === 'fee_pay' && $method === 'POST') {
        $body = readJsonBody();
        $appNo  = sanitize((string)($body['application_number'] ?? ''), 40);
        $payMethod = sanitize((string)($body['payment_method'] ?? ''), 50);
        $amount = (float)($body['amount'] ?? 0);

        $stmt = $pdo->prepare('SELECT s.student_name, s.course, a.total_fee, a.amount_paid, a.pending_fee FROM Students s INNER JOIN Admissions a ON s.application_number = a.application_number WHERE s.application_number = ?');
        $stmt->execute([$appNo]);
        $student = $stmt->fetch();
        if (!$student) respond(['ok' => false, 'error' => 'Student not found.'], 404);
        if ($amount <= 0 || $amount > (float)$student['pending_fee']) {
            respond(['ok' => false, 'error' => 'Invalid payment amount.'], 400);
        }

        $newPaid = (float)$student['amount_paid'] + $amount;
        $remaining = (float)$student['total_fee'] - $newPaid;
        $receiptNo = 'RCP-' . date('Y') . '-' . random_int(1000, 9999);

        $pdo->beginTransaction();
        $pdo->prepare('INSERT INTO FeePayments (receipt_number, application_number, student_name, course, amount, payment_method, remaining_fee, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$receiptNo, $appNo, $student['student_name'], $student['course'], $amount, $payMethod, $remaining, 'Completed']);
        $pdo->prepare('UPDATE Admissions SET amount_paid = ?, pending_fee = ? WHERE application_number = ?')
            ->execute([$newPaid, $remaining, $appNo]);
        $pdo->commit();

        respond(['ok' => true, 'message' => 'Payment recorded.', 'receipt_number' => $receiptNo, 'remaining_fee' => $remaining], 201);
    }

    // 7. Leave Application (INSERT)
    if ($action === 'leave_create' && $method === 'POST') {
        $body = readJsonBody();
        $appNo = sanitize((string)($body['application_number'] ?? ''), 40);
        $type  = sanitize((string)($body['leave_type'] ?? ''), 60);
        $start = sanitize((string)($body['start_date'] ?? ''), 20);
        $end   = sanitize((string)($body['end_date'] ?? ''), 20);
        $reason = sanitize((string)($body['reason'] ?? ''), 500);

        $days = (int)floor((strtotime($end) - strtotime($start)) / 86400) + 1;
        if ($days < 1 || mb_strlen($reason) < 5) {
            respond(['ok' => false, 'error' => 'End date must not be earlier than start date and reason is required.'], 400);
        }

        $stmt = $pdo->prepare('SELECT student_name, course FROM Students WHERE application_number = ?');
        $stmt->execute([$appNo]);
        $student = $stmt->fetch();
        if (!$student) respond(['ok' => false, 'error' => 'Student not found.'], 404);

        $leaveId = 'LVE-' . date('Y') . '-' . random_int(1000, 9999);
        $pdo->prepare('INSERT INTO LeaveApplications (leave_id, application_number, student_name, course, leave_type, start_date, end_date, total_days, reason, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$leaveId, $appNo, $student['student_name'], $student['course'], $type, $start, $end, $days, $reason, 'Pending']);

        respond(['ok' => true, 'message' => 'Leave request submitted.', 'leave_id' => $leaveId], 201);
    }

    // 8. Update Student Profile (UPDATE)
    if ($action === 'profile_update' && $method === 'PUT') {
        $body = readJsonBody();
        $appNo = sanitize((string)($body['application_number'] ?? ''), 40);
        $email = sanitize((string)($body['email'] ?? ''), 120);
        $mobile = sanitize((string)($body['mobile'] ?? ''), 15);
        $emerg  = sanitize((string)($body['emergency_contact'] ?? ''), 15);
        $addr   = sanitize((string)($body['address'] ?? ''), 300);
        $mode   = sanitize((string)($body['study_mode'] ?? 'Offline'), 20);

        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^\d{10}$/', $mobile)) {
            respond(['ok' => false, 'error' => 'Valid email and 10-digit mobile number are required.'], 400);
        }

        $pdo->beginTransaction();
        $pdo->prepare('UPDATE StudentProfiles SET email = ?, mobile = ?, emergency_contact = ?, address = ? WHERE application_number = ?')
            ->execute([$email, $mobile, $emerg, $addr, $appNo]);
        $pdo->prepare('UPDATE Students SET study_mode = ? WHERE application_number = ?')
            ->execute([$mode, $appNo]);
        $pdo->commit();

        respond(['ok' => true, 'message' => 'Student profile updated successfully.']);
    }

    // 9. DELETE Leave Request (DELETE)
    if ($action === 'leave_delete' && $method === 'DELETE') {
        $leaveId = sanitize((string)($_GET['leave_id'] ?? ''), 40);
        $stmt = $pdo->prepare('DELETE FROM LeaveApplications WHERE leave_id = ?');
        $stmt->execute([$leaveId]);
        if ($stmt->rowCount() === 0) respond(['ok' => false, 'error' => 'Leave record not found.'], 404);
        respond(['ok' => true, 'message' => "Leave request {$leaveId} deleted."]);
    }

    // 10. DELETE Admission / Student Record (DELETE)
    if ($action === 'admission_delete' && $method === 'DELETE') {
        $appNo = sanitize((string)($_GET['app_no'] ?? ''), 40);
        $stmt = $pdo->prepare('DELETE FROM Students WHERE application_number = ?');
        $stmt->execute([$appNo]);
        if ($stmt->rowCount() === 0) respond(['ok' => false, 'error' => 'Student record not found.'], 404);
        respond(['ok' => true, 'message' => "Student record {$appNo} deleted."]);
    }

    respond(['ok' => false, 'error' => 'Unsupported endpoint or method.'], 404);
} catch (Throwable $e) {
    respond(['ok' => false, 'error' => $e->getMessage()], 500);
}
