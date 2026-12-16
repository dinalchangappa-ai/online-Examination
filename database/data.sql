-- ONLINE EXAMINATION SYSTEM - Base Reference Seed Script
-- Note: Demo users with BCrypt-hashed passwords and rich sample examinations (>= 50 marks)
-- are seeded automatically on startup by com.onlineexam.config.DataInitializer when app.demo.seed=true.

USE online_exam_db;

INSERT IGNORE INTO roles (id, name) VALUES
(1, 'ROLE_ADMIN'),
(2, 'ROLE_FACULTY'),
(3, 'ROLE_STUDENT');

INSERT IGNORE INTO academic_years (id, year_label, current_year) VALUES
(1, '2025-2026', TRUE),
(2, '2026-2027', FALSE);

INSERT IGNORE INTO semesters (id, semester_number, label) VALUES
(1, 1, 'Semester 1'),
(2, 2, 'Semester 2'),
(3, 3, 'Semester 3'),
(4, 4, 'Semester 4'),
(5, 5, 'Semester 5'),
(6, 6, 'Semester 6'),
(7, 7, 'Semester 7'),
(8, 8, 'Semester 8');
