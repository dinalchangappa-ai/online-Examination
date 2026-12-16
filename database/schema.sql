-- ONLINE EXAMINATION SYSTEM - MySQL 8 Relational Schema
CREATE DATABASE IF NOT EXISTS online_exam_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE online_exam_db;

CREATE TABLE IF NOT EXISTS roles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(32) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(64) NOT NULL UNIQUE,
    email VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    role_id BIGINT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id),
    INDEX idx_users_username (username),
    INDEX idx_users_email (email)
);

CREATE TABLE IF NOT EXISTS academic_years (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    year_label VARCHAR(32) NOT NULL UNIQUE,
    current_year BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS departments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    code VARCHAR(20) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS courses (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    code VARCHAR(30) NOT NULL UNIQUE,
    program_category VARCHAR(40) NOT NULL,
    duration_semesters INT NOT NULL
);

CREATE TABLE IF NOT EXISTS branches (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    code VARCHAR(24) NOT NULL,
    course_id BIGINT NOT NULL,
    department_id BIGINT,
    CONSTRAINT fk_branches_course FOREIGN KEY (course_id) REFERENCES courses(id),
    CONSTRAINT fk_branches_dept FOREIGN KEY (department_id) REFERENCES departments(id),
    CONSTRAINT uk_branch_course_code UNIQUE (course_id, code)
);

CREATE TABLE IF NOT EXISTS semesters (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    semester_number INT NOT NULL UNIQUE,
    label VARCHAR(40) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS subjects (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    code VARCHAR(30) NOT NULL UNIQUE,
    credits INT NOT NULL DEFAULT 4,
    course_id BIGINT NOT NULL,
    branch_id BIGINT NOT NULL,
    semester_id BIGINT NOT NULL,
    CONSTRAINT fk_subjects_course FOREIGN KEY (course_id) REFERENCES courses(id),
    CONSTRAINT fk_subjects_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
    CONSTRAINT fk_subjects_semester FOREIGN KEY (semester_id) REFERENCES semesters(id)
);

CREATE TABLE IF NOT EXISTS faculty (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    employee_code VARCHAR(32) NOT NULL UNIQUE,
    designation VARCHAR(80) NOT NULL DEFAULT 'Assistant Professor',
    department_id BIGINT,
    CONSTRAINT fk_faculty_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_faculty_dept FOREIGN KEY (department_id) REFERENCES departments(id)
);

CREATE TABLE IF NOT EXISTS students (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    registration_number VARCHAR(40) NOT NULL UNIQUE,
    course_id BIGINT NOT NULL,
    branch_id BIGINT NOT NULL,
    semester_id BIGINT NOT NULL,
    academic_year_id BIGINT NOT NULL,
    phone VARCHAR(20),
    CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_students_course FOREIGN KEY (course_id) REFERENCES courses(id),
    CONSTRAINT fk_students_branch FOREIGN KEY (branch_id) REFERENCES branches(id),
    CONSTRAINT fk_students_semester FOREIGN KEY (semester_id) REFERENCES semesters(id),
    CONSTRAINT fk_students_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
    INDEX idx_student_reg_no (registration_number)
);

CREATE TABLE IF NOT EXISTS enrollments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id BIGINT NOT NULL,
    subject_id BIGINT NOT NULL,
    academic_year_id BIGINT NOT NULL,
    enrolled_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_enroll_student FOREIGN KEY (student_id) REFERENCES students(id),
    CONSTRAINT fk_enroll_subject FOREIGN KEY (subject_id) REFERENCES subjects(id),
    CONSTRAINT fk_enroll_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
    CONSTRAINT uk_student_subject_year UNIQUE (student_id, subject_id, academic_year_id)
);

CREATE TABLE IF NOT EXISTS faculty_subjects (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    faculty_id BIGINT NOT NULL,
    subject_id BIGINT NOT NULL,
    academic_year_id BIGINT NOT NULL,
    CONSTRAINT fk_fs_faculty FOREIGN KEY (faculty_id) REFERENCES faculty(id),
    CONSTRAINT fk_fs_subject FOREIGN KEY (subject_id) REFERENCES subjects(id),
    CONSTRAINT fk_fs_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
    CONSTRAINT uk_faculty_subject_year UNIQUE (faculty_id, subject_id, academic_year_id)
);

CREATE TABLE IF NOT EXISTS examinations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(160) NOT NULL,
    exam_type VARCHAR(30) NOT NULL,
    subject_id BIGINT NOT NULL,
    academic_year_id BIGINT NOT NULL,
    created_by_faculty_id BIGINT,
    start_time DATETIME NOT NULL,
    closing_time DATETIME NOT NULL,
    duration_minutes INT NOT NULL,
    maximum_marks INT NOT NULL CHECK (maximum_marks >= 50),
    passing_marks INT NOT NULL,
    target_question_count INT NOT NULL DEFAULT 10,
    randomize_questions BOOLEAN NOT NULL DEFAULT TRUE,
    randomize_options BOOLEAN NOT NULL DEFAULT TRUE,
    published BOOLEAN NOT NULL DEFAULT FALSE,
    results_published BOOLEAN NOT NULL DEFAULT FALSE,
    instructions VARCHAR(1000),
    CONSTRAINT fk_exam_subject FOREIGN KEY (subject_id) REFERENCES subjects(id),
    CONSTRAINT fk_exam_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
    CONSTRAINT fk_exam_faculty FOREIGN KEY (created_by_faculty_id) REFERENCES faculty(id),
    INDEX idx_exam_subject (subject_id),
    INDEX idx_exam_window (start_time, closing_time)
);

CREATE TABLE IF NOT EXISTS questions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    examination_id BIGINT,
    subject_id BIGINT NOT NULL,
    question_type VARCHAR(24) NOT NULL,
    question_text TEXT NOT NULL,
    topic VARCHAR(120) NOT NULL,
    difficulty_level VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    marks INT NOT NULL CHECK (marks >= 1),
    correct_answer VARCHAR(500),
    reference_explanation TEXT,
    CONSTRAINT fk_q_exam FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE CASCADE,
    CONSTRAINT fk_q_subject FOREIGN KEY (subject_id) REFERENCES subjects(id)
);

CREATE TABLE IF NOT EXISTS question_options (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    question_id BIGINT NOT NULL,
    option_text VARCHAR(500) NOT NULL,
    option_order INT NOT NULL,
    is_correct BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_qo_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS exam_attempts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    examination_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    started_at DATETIME NOT NULL,
    deadline_at DATETIME NOT NULL,
    submitted_at DATETIME,
    status VARCHAR(24) NOT NULL DEFAULT 'IN_PROGRESS',
    question_order_csv VARCHAR(2000),
    CONSTRAINT fk_attempt_exam FOREIGN KEY (examination_id) REFERENCES examinations(id),
    CONSTRAINT fk_attempt_student FOREIGN KEY (student_id) REFERENCES students(id),
    CONSTRAINT uk_attempt_exam_student UNIQUE (examination_id, student_id)
);

CREATE TABLE IF NOT EXISTS student_answers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    attempt_id BIGINT NOT NULL,
    question_id BIGINT NOT NULL,
    selected_option_id BIGINT,
    answer_text TEXT,
    marked_for_review BOOLEAN NOT NULL DEFAULT FALSE,
    marks_awarded DOUBLE,
    evaluated BOOLEAN NOT NULL DEFAULT FALSE,
    faculty_remarks VARCHAR(500),
    saved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sa_attempt FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE,
    CONSTRAINT fk_sa_question FOREIGN KEY (question_id) REFERENCES questions(id),
    CONSTRAINT fk_sa_option FOREIGN KEY (selected_option_id) REFERENCES question_options(id),
    CONSTRAINT uk_answer_attempt_question UNIQUE (attempt_id, question_id)
);

CREATE TABLE IF NOT EXISTS results (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    attempt_id BIGINT NOT NULL UNIQUE,
    examination_id BIGINT NOT NULL,
    student_id BIGINT NOT NULL,
    objective_marks DOUBLE NOT NULL DEFAULT 0,
    descriptive_marks DOUBLE NOT NULL DEFAULT 0,
    total_marks_obtained DOUBLE NOT NULL DEFAULT 0,
    maximum_marks INT NOT NULL,
    percentage DOUBLE NOT NULL DEFAULT 0,
    passed BOOLEAN NOT NULL DEFAULT FALSE,
    descriptive_fully_graded BOOLEAN NOT NULL DEFAULT FALSE,
    published BOOLEAN NOT NULL DEFAULT FALSE,
    published_at DATETIME,
    calculated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_res_attempt FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id),
    CONSTRAINT fk_res_exam FOREIGN KEY (examination_id) REFERENCES examinations(id),
    CONSTRAINT fk_res_student FOREIGN KEY (student_id) REFERENCES students(id)
);

CREATE TABLE IF NOT EXISTS announcements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    course_id BIGINT,
    posted_by_user_id BIGINT,
    posted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_ann_course FOREIGN KEY (course_id) REFERENCES courses(id),
    CONSTRAINT fk_ann_user FOREIGN KEY (posted_by_user_id) REFERENCES users(id)
);
