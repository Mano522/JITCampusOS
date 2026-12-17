-- ============================================================
-- Jyothy Institute of Technology - College Management Portal
-- MySQL Database Schema (PHP + MySQL Assignment Stack)
-- Tables: PortalUsers, Students, Admissions, FeePayments,
--         LeaveApplications, StudentProfiles
-- ============================================================

CREATE DATABASE IF NOT EXISTS jit_college_portal
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE jit_college_portal;

-- 1. PortalUsers (Authentication for Student & Admin)
CREATE TABLE IF NOT EXISTS PortalUsers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  application_number VARCHAR(40) DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Students (Master Student Directory)
CREATE TABLE IF NOT EXISTS Students (
  application_number VARCHAR(40) PRIMARY KEY,
  student_name VARCHAR(120) NOT NULL,
  dob DATE NOT NULL,
  gender ENUM('Male', 'Female', 'Other') NOT NULL,
  course VARCHAR(100) NOT NULL,
  study_mode ENUM('Online', 'Offline') NOT NULL DEFAULT 'Offline',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. StudentProfiles (Contact & Academic Profile Details)
CREATE TABLE IF NOT EXISTS StudentProfiles (
  profile_id INT AUTO_INCREMENT PRIMARY KEY,
  application_number VARCHAR(40) NOT NULL UNIQUE,
  email VARCHAR(120) NOT NULL,
  mobile VARCHAR(15) NOT NULL,
  address TEXT NOT NULL,
  emergency_contact VARCHAR(15) DEFAULT '',
  qualifying_exam VARCHAR(80) NOT NULL,
  score_value VARCHAR(20) NOT NULL,
  extra_details JSON NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_profile_student
    FOREIGN KEY (application_number) REFERENCES Students(application_number)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 4. Admissions (Admission Status & Fee Summary)
CREATE TABLE IF NOT EXISTS Admissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  application_number VARCHAR(40) NOT NULL UNIQUE,
  total_fee DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  amount_paid DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  pending_fee DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  status ENUM('Under Review', 'Approved', 'Pending', 'Rejected') NOT NULL DEFAULT 'Under Review',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_admission_student
    FOREIGN KEY (application_number) REFERENCES Students(application_number)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 5. FeePayments (Simulated Fee Transactions & Receipts)
CREATE TABLE IF NOT EXISTS FeePayments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  receipt_number VARCHAR(40) NOT NULL UNIQUE,
  application_number VARCHAR(40) NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  course VARCHAR(100) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  payment_method VARCHAR(50) NOT NULL,
  remaining_fee DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  status VARCHAR(30) NOT NULL DEFAULT 'Completed',
  paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payment_student
    FOREIGN KEY (application_number) REFERENCES Students(application_number)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- 6. LeaveApplications (Student Leave Requests)
CREATE TABLE IF NOT EXISTS LeaveApplications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  leave_id VARCHAR(40) NOT NULL UNIQUE,
  application_number VARCHAR(40) NOT NULL,
  student_name VARCHAR(120) NOT NULL,
  course VARCHAR(100) NOT NULL,
  leave_type VARCHAR(60) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  total_days INT NOT NULL,
  reason TEXT NOT NULL,
  status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_leave_student
    FOREIGN KEY (application_number) REFERENCES Students(application_number)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

-- Seed Demo Student & Admin
INSERT IGNORE INTO Students (application_number, student_name, dob, gender, course, study_mode)
VALUES ('ADM-2026-1001', 'Aarav Sharma', '2005-08-14', 'Male', 'B.Tech Computer Science', 'Offline');

INSERT IGNORE INTO StudentProfiles (application_number, email, mobile, address, emergency_contact, qualifying_exam, score_value, extra_details)
VALUES (
  'ADM-2026-1001',
  'aarav.sharma@jyothyit.ac.in',
  '9876543210',
  '42 Residency Road, Bengaluru, Karnataka 560025',
  '9876501234',
  '10+2 / HSC',
  '91.4%',
  '{"stream":"Science (PCM)","board":"CBSE","labTrack":"AI & Systems"}'
);

INSERT IGNORE INTO Admissions (application_number, total_fee, amount_paid, pending_fee, status)
VALUES ('ADM-2026-1001', 120000.00, 45000.00, 75000.00, 'Approved');

INSERT IGNORE INTO FeePayments (receipt_number, application_number, student_name, course, amount, payment_method, remaining_fee, status)
VALUES ('RCP-2026-4001', 'ADM-2026-1001', 'Aarav Sharma', 'B.Tech Computer Science', 45000.00, 'UPI', 75000.00, 'Completed');

INSERT IGNORE INTO LeaveApplications (leave_id, application_number, student_name, course, leave_type, start_date, end_date, total_days, reason, status)
VALUES ('LVE-2026-7001', 'ADM-2026-1001', 'Aarav Sharma', 'B.Tech Computer Science', 'Academic / On-Duty', '2026-12-14', '2026-12-16', 3, 'Participating in Inter-University Hackathon Finals at IIT Madras.', 'Approved');
