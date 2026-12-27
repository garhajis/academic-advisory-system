-- AI-Powered Student Academic Advisory System
-- MySQL schema (works with XAMPP's MySQL/MariaDB)

CREATE DATABASE IF NOT EXISTS advisory_system
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE advisory_system;

DROP TABLE IF EXISTS feedback;
DROP TABLE IF EXISTS advisor_notes;
DROP TABLE IF EXISTS predictions;
DROP TABLE IF EXISTS academic_records;
DROP TABLE IF EXISTS students;
DROP TABLE IF EXISTS users;

-- All system users: students, academic advisors and administrators
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(120) NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('student','advisor','admin') NOT NULL DEFAULT 'student',
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Student profile, linked to a user account and an assigned advisor
CREATE TABLE students (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  user_id        INT NOT NULL UNIQUE,
  reg_no         VARCHAR(40) NOT NULL UNIQUE,
  programme      VARCHAR(120) NOT NULL,
  year_of_study  TINYINT NOT NULL DEFAULT 1,
  advisor_id     INT NULL,
  FOREIGN KEY (user_id)    REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (advisor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Academic indicators per semester (the ML model's input features)
CREATE TABLE academic_records (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  student_id      INT NOT NULL,
  semester        VARCHAR(30) NOT NULL,
  attendance_rate DECIMAL(5,2) NOT NULL,  -- percent 0-100
  cat_avg         DECIMAL(5,2) NOT NULL,  -- percent 0-100
  assignment_avg  DECIMAL(5,2) NOT NULL,  -- percent 0-100
  prev_gpa        DECIMAL(3,2) NOT NULL,  -- 0.00-4.00
  study_hours     DECIMAL(4,1) NOT NULL,  -- hours per week
  units_failed    TINYINT NOT NULL DEFAULT 0,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Model output: risk probability, level and generated recommendations
CREATE TABLE predictions (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  student_id       INT NOT NULL,
  record_id        INT NOT NULL,
  risk_probability DECIMAL(5,4) NOT NULL,
  risk_level       ENUM('Low','Medium','High') NOT NULL,
  recommendations  TEXT NOT NULL,           -- JSON array
  model_name       VARCHAR(60) NOT NULL,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (record_id)  REFERENCES academic_records(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Advisor follow-up notes visible to the student
CREATE TABLE advisor_notes (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  student_id  INT NOT NULL,
  advisor_id  INT NOT NULL,
  note        TEXT NOT NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (advisor_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- User feedback on the system (for evaluation / Chapter 4)
CREATE TABLE feedback (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  rating      TINYINT NOT NULL,      -- 1-5
  comment     TEXT,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
