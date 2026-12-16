import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'online_exam.sqlite');
export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const keyBuf = Buffer.from(key, 'hex');
  const derived = scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return timingSafeEqual(keyBuf, derived);
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('ADMIN','FACULTY','STUDENT')),
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS academic_years (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year_label TEXT NOT NULL UNIQUE,
      current_year INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      code TEXT NOT NULL UNIQUE,
      program_category TEXT NOT NULL,
      duration_semesters INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS branches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      code TEXT NOT NULL,
      course_id INTEGER NOT NULL REFERENCES courses(id),
      department_id INTEGER REFERENCES departments(id),
      UNIQUE(course_id, code)
    );

    CREATE TABLE IF NOT EXISTS semesters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      semester_number INTEGER NOT NULL UNIQUE,
      label TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      credits INTEGER NOT NULL DEFAULT 4,
      course_id INTEGER NOT NULL REFERENCES courses(id),
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      semester_id INTEGER NOT NULL REFERENCES semesters(id)
    );

    CREATE TABLE IF NOT EXISTS faculty (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
      employee_code TEXT NOT NULL UNIQUE,
      designation TEXT NOT NULL DEFAULT 'Assistant Professor',
      department_id INTEGER REFERENCES departments(id)
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id),
      registration_number TEXT NOT NULL UNIQUE,
      course_id INTEGER NOT NULL REFERENCES courses(id),
      branch_id INTEGER NOT NULL REFERENCES branches(id),
      semester_id INTEGER NOT NULL REFERENCES semesters(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      phone TEXT
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      enrolled_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(student_id, subject_id, academic_year_id)
    );

    CREATE TABLE IF NOT EXISTS faculty_subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      faculty_id INTEGER NOT NULL REFERENCES faculty(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      UNIQUE(faculty_id, subject_id, academic_year_id)
    );

    CREATE TABLE IF NOT EXISTS examinations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      exam_type TEXT NOT NULL,
      subject_id INTEGER NOT NULL REFERENCES subjects(id),
      academic_year_id INTEGER NOT NULL REFERENCES academic_years(id),
      created_by_faculty_id INTEGER REFERENCES faculty(id),
      start_time TEXT NOT NULL,
      closing_time TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      maximum_marks INTEGER NOT NULL CHECK(maximum_marks >= 50),
      passing_marks INTEGER NOT NULL,
      target_question_count INTEGER NOT NULL DEFAULT 10,
      randomize_questions INTEGER NOT NULL DEFAULT 1,
      randomize_options INTEGER NOT NULL DEFAULT 1,
      published INTEGER NOT NULL DEFAULT 0,
      results_published INTEGER NOT NULL DEFAULT 0,
      instructions TEXT
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      examination_id INTEGER REFERENCES examinations(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id),
      question_type TEXT NOT NULL CHECK(question_type IN ('MCQ','TRUE_FALSE','SHORT_ANSWER','LONG_ANSWER')),
      question_text TEXT NOT NULL,
      topic TEXT NOT NULL,
      difficulty_level TEXT NOT NULL DEFAULT 'MEDIUM',
      marks INTEGER NOT NULL CHECK(marks >= 1),
      correct_answer TEXT,
      reference_explanation TEXT
    );

    CREATE TABLE IF NOT EXISTS question_options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
      option_text TEXT NOT NULL,
      option_order INTEGER NOT NULL,
      is_correct INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS exam_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      examination_id INTEGER NOT NULL REFERENCES examinations(id),
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      started_at TEXT NOT NULL,
      deadline_at TEXT NOT NULL,
      submitted_at TEXT,
      status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
      question_order_json TEXT,
      option_orders_json TEXT,
      UNIQUE(examination_id, student_id)
    );

    CREATE TABLE IF NOT EXISTS student_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempt_id INTEGER NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
      question_id INTEGER NOT NULL REFERENCES questions(id),
      selected_option_id INTEGER REFERENCES question_options(id),
      answer_text TEXT,
      marked_for_review INTEGER NOT NULL DEFAULT 0,
      marks_awarded REAL,
      evaluated INTEGER NOT NULL DEFAULT 0,
      faculty_remarks TEXT,
      saved_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(attempt_id, question_id)
    );

    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempt_id INTEGER NOT NULL UNIQUE REFERENCES exam_attempts(id) ON DELETE CASCADE,
      examination_id INTEGER NOT NULL REFERENCES examinations(id),
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      objective_marks REAL NOT NULL DEFAULT 0,
      descriptive_marks REAL NOT NULL DEFAULT 0,
      total_marks_obtained REAL NOT NULL DEFAULT 0,
      maximum_marks INTEGER NOT NULL,
      percentage REAL NOT NULL DEFAULT 0,
      passed INTEGER NOT NULL DEFAULT 0,
      descriptive_fully_graded INTEGER NOT NULL DEFAULT 0,
      published INTEGER NOT NULL DEFAULT 0,
      published_at TEXT,
      calculated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      course_id INTEGER REFERENCES courses(id),
      posted_by_user_id INTEGER REFERENCES users(id),
      posted_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (userCount > 0) return;

  seedDemoData();
}

function seedDemoData(): void {
  const insYear = db.prepare('INSERT INTO academic_years (year_label, current_year) VALUES (?, ?)');
  const ay1 = Number(insYear.run('2025-2026', 1).lastInsertRowid);
  insYear.run('2026-2027', 0);

  const insSem = db.prepare('INSERT INTO semesters (semester_number, label) VALUES (?, ?)');
  const sem1 = Number(insSem.run(1, 'Semester 1').lastInsertRowid);
  const sem2 = Number(insSem.run(2, 'Semester 2').lastInsertRowid);
  const sem3 = Number(insSem.run(3, 'Semester 3').lastInsertRowid);
  const sem4 = Number(insSem.run(4, 'Semester 4').lastInsertRowid);
  const sem5 = Number(insSem.run(5, 'Semester 5').lastInsertRowid);
  insSem.run(6, 'Semester 6');
  insSem.run(7, 'Semester 7');
  insSem.run(8, 'Semester 8');

  const insDept = db.prepare('INSERT INTO departments (name, code) VALUES (?, ?)');
  const deptCs = Number(insDept.run('Computer Science & Engineering', 'CS').lastInsertRowid);
  const deptMech = Number(insDept.run('Mechanical Engineering', 'ME').lastInsertRowid);
  const deptEc = Number(insDept.run('Electronics & Communication', 'EC').lastInsertRowid);
  const deptMgmt = Number(insDept.run('Commerce & Management', 'CM').lastInsertRowid);
  const deptEdu = Number(insDept.run('Education & Humanities', 'ED').lastInsertRowid);

  const insCourse = db.prepare('INSERT INTO courses (name, code, program_category, duration_semesters) VALUES (?, ?, ?, ?)');
  const cEngg = Number(insCourse.run('B.E. / B.Tech Engineering', 'ENGG', 'Engineering', 8).lastInsertRowid);
  const cDip = Number(insCourse.run('Diploma in Engineering', 'DIPLOMA', 'Diploma', 6).lastInsertRowid);
  const cBca = Number(insCourse.run('BCA (Bachelor of Computer Applications)', 'BCA', 'Degree', 6).lastInsertRowid);
  const cBcom = Number(insCourse.run('B.Com (Bachelor of Commerce)', 'BCOM', 'Degree', 6).lastInsertRowid);
  const cMca = Number(insCourse.run('MCA (Master of Computer Applications)', 'MCA', 'Postgraduate', 4).lastInsertRowid);
  const cMba = Number(insCourse.run('MBA (Master of Business Administration)', 'MBA', 'Postgraduate', 4).lastInsertRowid);
  const cBed = Number(insCourse.run('B.Ed (Bachelor of Education)', 'BED', 'Education', 4).lastInsertRowid);

  const insBranch = db.prepare('INSERT INTO branches (name, code, course_id, department_id) VALUES (?, ?, ?, ?)');
  const bCse = Number(insBranch.run('Computer Science and Engineering', 'CSE', cEngg, deptCs).lastInsertRowid);
  insBranch.run('Electronics and Communication', 'ECE', cEngg, deptEc);
  insBranch.run('Electrical and Electronics', 'EEE', cEngg, deptEc);
  insBranch.run('Mechanical Engineering', 'MECH', cEngg, deptMech);
  insBranch.run('Civil Engineering', 'CIVIL', cEngg, deptMech);
  insBranch.run('Information Science and Engineering', 'ISE', cEngg, deptCs);
  const bDipMech = Number(insBranch.run('Mechanical Engineering', 'MECH', cDip, deptMech).lastInsertRowid);
  insBranch.run('Computer Science', 'CSE', cDip, deptCs);
  insBranch.run('Civil Engineering', 'CIVIL', cDip, deptMech);
  const bBca = Number(insBranch.run('Computer Applications', 'CA', cBca, deptCs).lastInsertRowid);
  const bBcom = Number(insBranch.run('Accounting & Finance', 'AF', cBcom, deptMgmt).lastInsertRowid);
  const bMca = Number(insBranch.run('Master of Computer Applications', 'MCA', cMca, deptCs).lastInsertRowid);
  insBranch.run('Business Analytics & Finance', 'MBA-FIN', cMba, deptMgmt);
  insBranch.run('Pedagogy & Educational Technology', 'EDU', cBed, deptEdu);

  const insSubj = db.prepare('INSERT INTO subjects (name, code, credits, course_id, branch_id, semester_id) VALUES (?, ?, ?, ?, ?, ?)');
  const sDbms = Number(insSubj.run('Database Management Systems', 'CS501', 4, cEngg, bCse, sem5).lastInsertRowid);
  const sOs = Number(insSubj.run('Operating Systems', 'CS502', 4, cEngg, bCse, sem5).lastInsertRowid);
  const sCn = Number(insSubj.run('Computer Networks', 'CS503', 4, cEngg, bCse, sem5).lastInsertRowid);
  const sThermo = Number(insSubj.run('Applied Thermodynamics', 'DME401', 4, cDip, bDipMech, sem4).lastInsertRowid);
  const sJavaBca = Number(insSubj.run('Object Oriented Programming in Java', 'BCA301', 4, cBca, bBca, sem3).lastInsertRowid);
  const sFinAcc = Number(insSubj.run('Corporate Financial Accounting', 'BCM201', 4, cBcom, bBcom, sem2).lastInsertRowid);
  const sAdvAlgo = Number(insSubj.run('Advanced Data Structures & Algorithms', 'MCA101', 4, cMca, bMca, sem1).lastInsertRowid);

  const insUser = db.prepare('INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, ?)');
  const adminUserId = Number(insUser.run('admin', 'admin@college.edu', hashPassword('Admin@123'), 'Dr. Rajeshwar Rao', 'ADMIN').lastInsertRowid);

  const facUser1 = Number(insUser.run('faculty_cs', 'ananya.sharma@college.edu', hashPassword('Faculty@123'), 'Prof. Ananya Sharma', 'FACULTY').lastInsertRowid);
  const facUser2 = Number(insUser.run('faculty_mech', 'vikram.patel@college.edu', hashPassword('Faculty@123'), 'Prof. Vikram Patel', 'FACULTY').lastInsertRowid);

  const insFac = db.prepare('INSERT INTO faculty (user_id, employee_code, designation, department_id) VALUES (?, ?, ?, ?)');
  const fac1 = Number(insFac.run(facUser1, 'FAC-CS-101', 'Associate Professor', deptCs).lastInsertRowid);
  const fac2 = Number(insFac.run(facUser2, 'FAC-ME-104', 'Senior Lecturer', deptMech).lastInsertRowid);

  const insFs = db.prepare('INSERT INTO faculty_subjects (faculty_id, subject_id, academic_year_id) VALUES (?, ?, ?)');
  [sDbms, sOs, sCn, sJavaBca, sAdvAlgo].forEach((sid) => insFs.run(fac1, sid, ay1));
  [sThermo, sFinAcc].forEach((sid) => insFs.run(fac2, sid, ay1));

  const insStud = db.prepare('INSERT INTO students (user_id, registration_number, course_id, branch_id, semester_id, academic_year_id, phone) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const insEnroll = db.prepare('INSERT INTO enrollments (student_id, subject_id, academic_year_id) VALUES (?, ?, ?)');

  const makeStudent = (u: string, em: string, name: string, reg: string, cId: number, bId: number, sId: number, subjs: number[]) => {
    const uid = Number(insUser.run(u, em, hashPassword('Student@123'), name, 'STUDENT').lastInsertRowid);
    const sid = Number(insStud.run(uid, reg, cId, bId, sId, ay1, '+91-98450-12345').lastInsertRowid);
    subjs.forEach((subId) => insEnroll.run(sid, subId, ay1));
    return sid;
  };

  const stCse = makeStudent('student_cse', 'arjun.mehta@student.edu', 'Arjun Mehta', '1CR22CS014', cEngg, bCse, sem5, [sDbms, sOs, sCn]);
  const stDip = makeStudent('student_dip', 'kiran.nayak@student.edu', 'Kiran Nayak', '22DME041', cDip, bDipMech, sem4, [sThermo]);
  const stBca = makeStudent('student_bca', 'sneha.kulkarni@student.edu', 'Sneha Kulkarni', '23BCA019', cBca, bBca, sem3, [sJavaBca]);
  const stBcom = makeStudent('student_bcom', 'rohan.verma@student.edu', 'Rohan Verma', '24BCM033', cBcom, bBcom, sem2, [sFinAcc]);
  const stMca = makeStudent('student_mca', 'priya.nair@student.edu', 'Priya Nair', '25MCA007', cMca, bMca, sem1, [sAdvAlgo]);

  const now = Date.now();
  const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();

  const insExam = db.prepare(`
    INSERT INTO examinations (title, exam_type, subject_id, academic_year_id, created_by_faculty_id, start_time, closing_time, duration_minutes, maximum_marks, passing_marks, target_question_count, randomize_questions, randomize_options, published, results_published, instructions)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insQ = db.prepare(`
    INSERT INTO questions (examination_id, subject_id, question_type, question_text, topic, difficulty_level, marks, correct_answer, reference_explanation)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insOpt = db.prepare('INSERT INTO question_options (question_id, option_text, option_order, is_correct) VALUES (?, ?, ?, ?)');

  const addMcq = (examId: number | null, subjId: number, text: string, topic: string, diff: string, marks: number, opts: [string, string, string, string], corrIdx: number, exp: string) => {
    const qid = Number(insQ.run(examId, subjId, 'MCQ', text, topic, diff, marks, opts[corrIdx], exp).lastInsertRowid);
    const optIds: number[] = [];
    opts.forEach((o, i) => {
      optIds.push(Number(insOpt.run(qid, o, i + 1, i === corrIdx ? 1 : 0).lastInsertRowid));
    });
    return { qid, optIds };
  };

  const addTf = (examId: number | null, subjId: number, text: string, topic: string, diff: string, marks: number, isTrue: boolean, exp: string) => {
    const qid = Number(insQ.run(examId, subjId, 'TRUE_FALSE', text, topic, diff, marks, isTrue ? 'True' : 'False', exp).lastInsertRowid);
    const tId = Number(insOpt.run(qid, 'True', 1, isTrue ? 1 : 0).lastInsertRowid);
    const fId = Number(insOpt.run(qid, 'False', 2, !isTrue ? 1 : 0).lastInsertRowid);
    return { qid, optIds: [tId, fId] };
  };

  const addDesc = (examId: number | null, subjId: number, type: 'SHORT_ANSWER' | 'LONG_ANSWER', text: string, topic: string, diff: string, marks: number, exp: string) => {
    const qid = Number(insQ.run(examId, subjId, type, text, topic, diff, marks, null, exp).lastInsertRowid);
    return { qid };
  };

  // 1. Live 50-mark DBMS IA-1 Exam for Engineering CSE Sem 5
  const examDbms = Number(insExam.run(
    'Internal Assessment 1 - Database Management Systems', 'IA_1', sDbms, ay1, fac1,
    iso(-3600_000), iso(7 * 86400_000), 45, 50, 20, 8, 1, 1, 1, 0,
    'All questions are compulsory. Objective questions are auto-graded; descriptive questions are graded by faculty.'
  ).lastInsertRowid);

  addMcq(examDbms, sDbms, 'Which normal form eliminates transitive functional dependencies between non-key attributes?', 'Normalization', 'MEDIUM', 5, ['First Normal Form (1NF)', 'Second Normal Form (2NF)', 'Third Normal Form (3NF)', 'Unnormalized Form (UNF)'], 2, '3NF removes transitive dependencies.');
  addMcq(examDbms, sDbms, 'Which SQL command removes all rows from a table without logging individual row deletions?', 'SQL DDL', 'EASY', 5, ['DELETE', 'TRUNCATE', 'DROP', 'CLEAR'], 1, 'TRUNCATE deallocates data pages directly.');
  addMcq(examDbms, sDbms, 'In ACID properties, which property ensures committed transactions survive system crashes?', 'Transactions', 'MEDIUM', 5, ['Atomicity', 'Consistency', 'Isolation', 'Durability'], 3, 'Durability guarantees persistence post-commit.');
  addMcq(examDbms, sDbms, 'Which index data structure is optimal for relational range queries?', 'Indexing', 'MEDIUM', 5, ['B+ Tree', 'Static Hash Table', 'Bloom Filter', 'Adjacency Matrix'], 0, 'B+ Trees keep sorted leaf pointers.');
  addTf(examDbms, sDbms, 'A candidate key can contain NULL values if it is not selected as the primary key.', 'Relational Keys', 'EASY', 5, false, 'Candidate keys must uniquely identify every tuple.');
  addTf(examDbms, sDbms, 'Strict Two-Phase Locking (2PL) prevents cascading aborts by holding exclusive locks until commit.', 'Concurrency Control', 'MEDIUM', 5, true, 'Strict 2PL releases X-locks only at commit/abort.');
  addDesc(examDbms, sDbms, 'SHORT_ANSWER', 'Differentiate between INNER JOIN and LEFT OUTER JOIN with a brief relational example.', 'SQL Joins', 'MEDIUM', 10, 'INNER JOIN returns matching tuples only; LEFT OUTER JOIN preserves unmatched left tuples with NULLs.');
  addDesc(examDbms, sDbms, 'LONG_ANSWER', 'Explain Boyce-Codd Normal Form (BCNF) and illustrate with an example how a 3NF relation can still violate BCNF.', 'Normalization', 'HARD', 10, 'In BCNF, for every non-trivial FD X->Y, X must be a superkey.');

  // 2. Live 50-mark Computer Networks IA-2 Exam (CSE Sem 5)
  const examCn = Number(insExam.run(
    'Internal Assessment 2 - Computer Networks', 'IA_2', sCn, ay1, fac1,
    iso(-3600_000), iso(10 * 86400_000), 60, 50, 20, 6, 1, 1, 1, 0,
    'Covers OSI layers, TCP congestion control, and IPv4 subnetting.'
  ).lastInsertRowid);
  addMcq(examCn, sCn, 'Which transport protocol provides connection-oriented, reliable byte-stream delivery?', 'Transport Layer', 'EASY', 10, ['UDP', 'TCP', 'ICMP', 'ARP'], 1, 'TCP ensures ordered reliable delivery.');
  addMcq(examCn, sCn, 'What is the default subnet mask for a Class C IPv4 address?', 'IP Addressing', 'EASY', 10, ['255.0.0.0', '255.255.0.0', '255.255.255.0', '255.255.255.128'], 2, '/24 mask is 255.255.255.0.');
  addTf(examCn, sCn, 'ARP resolves an IPv4 address into a 48-bit MAC hardware address.', 'Data Link Layer', 'EASY', 10, true, 'Address Resolution Protocol maps IP to MAC.');
  addDesc(examCn, sCn, 'LONG_ANSWER', 'Explain the TCP three-way handshake and slow-start congestion control mechanism.', 'TCP', 'HARD', 20, 'SYN, SYN-ACK, ACK followed by exponential cwnd growth.');

  // 3. Live 50-mark exams for Diploma, BCA, B.Com, MCA
  const examDip = Number(insExam.run(
    'Internal Assessment 1 - Applied Thermodynamics', 'IA_1', sThermo, ay1, fac2,
    iso(-3600_000), iso(7 * 86400_000), 60, 50, 20, 5, 1, 1, 1, 0, 'Thermodynamic cycles and laws.'
  ).lastInsertRowid);
  addMcq(examDip, sThermo, 'Which thermodynamic law defines entropy and direction of heat flow?', 'Laws of Thermodynamics', 'EASY', 10, ['Zeroth Law', 'First Law', 'Second Law', 'Third Law'], 2, 'Second law introduces entropy.');
  addMcq(examDip, sThermo, 'Carnot cycle consists of which four reversible processes?', 'Cycles', 'MEDIUM', 10, ['Two isothermal and two adiabatic', 'Two isobaric and two isochoric', 'Four isothermal', 'Two isobaric and two adiabatic'], 0, 'Carnot uses 2 isothermal + 2 adiabatic.');
  addTf(examDip, sThermo, 'In an adiabatic process, no heat enters or leaves the system.', 'Processes', 'EASY', 10, true, 'Q = 0 in adiabatic processes.');
  addDesc(examDip, sThermo, 'LONG_ANSWER', 'Derive the thermal efficiency expression for an ideal Otto cycle.', 'Air Standard Cycles', 'HARD', 20, 'eta = 1 - 1 / r^(gamma - 1).');

  const examBca = Number(insExam.run(
    'Internal Assessment 1 - Java Programming', 'IA_1', sJavaBca, ay1, fac1,
    iso(-3600_000), iso(7 * 86400_000), 60, 50, 20, 5, 1, 1, 1, 0, 'Core Java OOP and Collections.'
  ).lastInsertRowid);
  addMcq(examBca, sJavaBca, 'Which keyword prevents a Java class from being subclassed?', 'OOP', 'EASY', 10, ['static', 'final', 'abstract', 'private'], 1, 'final classes cannot be extended.');
  addMcq(examBca, sJavaBca, 'Which collection guarantees unique elements with O(1) average lookup?', 'Collections', 'MEDIUM', 10, ['ArrayList', 'LinkedList', 'HashSet', 'TreeMap'], 2, 'HashSet uses hashing.');
  addTf(examBca, sJavaBca, 'Java supports multiple inheritance of state through classes.', 'Inheritance', 'EASY', 10, false, 'Multiple inheritance is via interfaces only.');
  addDesc(examBca, sJavaBca, 'LONG_ANSWER', 'Explain method overloading vs method overriding with Java code snippets.', 'Polymorphism', 'MEDIUM', 20, 'Compile-time vs runtime polymorphism.');

  const examBcom = Number(insExam.run(
    'Internal Assessment 1 - Corporate Financial Accounting', 'IA_1', sFinAcc, ay1, fac2,
    iso(-3600_000), iso(7 * 86400_000), 60, 50, 20, 4, 1, 1, 1, 0, 'Balance sheet & depreciation.'
  ).lastInsertRowid);
  addMcq(examBcom, sFinAcc, 'Under the double-entry system, an increase in an asset account is recorded as:', 'Accounting Basics', 'EASY', 15, ['Debit', 'Credit', 'Liability', 'Reserve'], 0, 'Assets increase on debit.');
  addTf(examBcom, sFinAcc, 'Goodwill is classified as an intangible fixed asset.', 'Balance Sheet', 'EASY', 15, true, 'Goodwill is an intangible asset.');
  addDesc(examBcom, sFinAcc, 'LONG_ANSWER', 'Compare Straight Line Method (SLM) and Written Down Value (WDV) depreciation methods.', 'Depreciation', 'MEDIUM', 20, 'Fixed vs diminishing charge.');

  const examMca = Number(insExam.run(
    'Internal Assessment 1 - Advanced Algorithms', 'IA_1', sAdvAlgo, ay1, fac1,
    iso(-3600_000), iso(7 * 86400_000), 60, 50, 20, 4, 1, 1, 1, 0, 'Graph algorithms & DP.'
  ).lastInsertRowid);
  addMcq(examMca, sAdvAlgo, 'What is the time complexity of Dijkstra algorithm using a binary min-heap?', 'Graph Algorithms', 'MEDIUM', 15, ['O(V^2)', 'O((V + E) log V)', 'O(V E)', 'O(log V)'], 1, 'Priority queue operations give O((V+E)log V).');
  addTf(examMca, sAdvAlgo, 'Dynamic Programming requires optimal substructure and overlapping subproblems.', 'Dynamic Programming', 'EASY', 15, true, 'Both properties define DP.');
  addDesc(examMca, sAdvAlgo, 'LONG_ANSWER', 'Explain Bellman-Ford algorithm and how it detects negative-weight cycles.', 'Shortest Paths', 'HARD', 20, 'V-1 relaxations + V-th check.');

  // 4. Completed & Published 50-Mark Operating Systems Exam (gives immediate rich charts + printable marksheet + pending evaluation demo)
  const examOs = Number(insExam.run(
    'Internal Assessment 1 - Operating Systems', 'IA_1', sOs, ay1, fac1,
    iso(-5 * 86400_000), iso(-4 * 86400_000), 60, 50, 20, 5, 1, 1, 1, 1,
    'CPU scheduling, deadlocks, and virtual memory.'
  ).lastInsertRowid);

  const osQ1 = addMcq(examOs, sOs, 'Which CPU scheduling algorithm can cause starvation for long processes?', 'CPU Scheduling', 'MEDIUM', 10, ['Round Robin', 'Shortest Job First (SJF)', 'First Come First Served', 'Multilevel Queue with Aging'], 1, 'SJF favors short bursts.');
  const osQ2 = addMcq(examOs, sOs, 'Which is NOT one of Coffman’s four necessary conditions for deadlock?', 'Deadlocks', 'MEDIUM', 10, ['Mutual Exclusion', 'Hold and Wait', 'Preemption Allowed', 'Circular Wait'], 2, 'No Preemption is the Coffman condition.');
  const osQ3 = addTf(examOs, sOs, 'Thrashing occurs when a process spends more time paging than executing instructions.', 'Virtual Memory', 'EASY', 10, true, 'Excessive page faults cause thrashing.');
  const osQ4 = addDesc(examOs, sOs, 'SHORT_ANSWER', 'Differentiate between a Process and a Thread with respect to memory space.', 'Processes & Threads', 'MEDIUM', 10, 'Threads share address space; processes are isolated.');
  const osQ5 = addDesc(examOs, sOs, 'LONG_ANSWER', 'Explain Banker’s Algorithm for deadlock avoidance with Need matrix verification.', 'Deadlocks', 'HARD', 10, 'Checks Need <= Work iteratively.');

  const attOs = Number(db.prepare(`
    INSERT INTO exam_attempts (examination_id, student_id, started_at, deadline_at, submitted_at, status, question_order_json)
    VALUES (?, ?, ?, ?, ?, 'EVALUATED', ?)
  `).run(examOs, stCse, iso(-5 * 86400_000), iso(-5 * 86400_000 + 3600_000), iso(-5 * 86400_000 + 2640_000), JSON.stringify([osQ1.qid, osQ2.qid, osQ3.qid, osQ4.qid, osQ5.qid])).lastInsertRowid);

  const insSa = db.prepare(`
    INSERT INTO student_answers (attempt_id, question_id, selected_option_id, answer_text, marked_for_review, marks_awarded, evaluated, faculty_remarks)
    VALUES (?, ?, ?, ?, 0, ?, 1, ?)
  `);
  insSa.run(attOs, osQ1.qid, osQ1.optIds[1], null, 10, 'Correct');
  insSa.run(attOs, osQ2.qid, osQ2.optIds[2], null, 10, 'Correct');
  insSa.run(attOs, osQ3.qid, osQ3.optIds[0], null, 10, 'Correct');
  insSa.run(attOs, osQ4.qid, null, 'A process owns an independent virtual address space, whereas threads within a process share code, data, and heap segments while maintaining separate stacks and registers.', 8, 'Clear and concise distinction.');
  insSa.run(attOs, osQ5.qid, null, 'Banker algorithm computes Need = Max - Allocation and simulates granting requests only if a safe execution sequence exists across all processes.', 7, 'Good explanation of safe sequence.');

  db.prepare(`
    INSERT INTO results (attempt_id, examination_id, student_id, objective_marks, descriptive_marks, total_marks_obtained, maximum_marks, percentage, passed, descriptive_fully_graded, published, published_at)
    VALUES (?, ?, ?, 30, 15, 45, 50, 90.0, 1, 1, 1, ?)
  `).run(attOs, examOs, stCse, iso(-3 * 86400_000));

  // Add Question Bank standalone questions for Random Question Selection demonstration
  addMcq(null, sDbms, 'Which isolation level prevents dirty reads, non-repeatable reads, and phantom reads?', 'Transactions', 'HARD', 5, ['Read Uncommitted', 'Read Committed', 'Repeatable Read', 'Serializable'], 3, 'Serializable is strictest.');
  addMcq(null, sDbms, 'Which relational algebra operation selects specific columns from a relation?', 'Relational Algebra', 'EASY', 5, ['Selection (sigma)', 'Projection (pi)', 'Cartesian Product', 'Rename (rho)'], 1, 'Projection selects attributes.');
  addTf(null, sDbms, 'A foreign key in a child table can reference a unique non-primary key in the parent table.', 'Constraints', 'MEDIUM', 5, true, 'Foreign keys can reference UNIQUE constraints.');

  // Seed a submitted ungraded attempt for BCA so Faculty has a live submission ready to evaluate & publish
  const attBca = Number(db.prepare(`
    INSERT INTO exam_attempts (examination_id, student_id, started_at, deadline_at, submitted_at, status)
    VALUES (?, ?, ?, ?, ?, 'SUBMITTED')
  `).run(examBca, stBca, iso(-7200_000), iso(-3600_000), iso(-4200_000)).lastInsertRowid);
  const bcaQs = db.prepare('SELECT id, question_type, marks FROM questions WHERE examination_id = ?').all(examBca) as Array<{ id: number; question_type: string; marks: number }>;
  for (const q of bcaQs) {
    if (q.question_type === 'MCQ' || q.question_type === 'TRUE_FALSE') {
      const corrOpt = db.prepare('SELECT id FROM question_options WHERE question_id = ? AND is_correct = 1').get(q.id) as { id: number };
      db.prepare('INSERT INTO student_answers (attempt_id, question_id, selected_option_id, marks_awarded, evaluated) VALUES (?, ?, ?, ?, 1)').run(attBca, q.id, corrOpt.id, q.marks);
    } else {
      db.prepare('INSERT INTO student_answers (attempt_id, question_id, answer_text, marks_awarded, evaluated) VALUES (?, ?, ?, NULL, 0)')
        .run(attBca, q.id, 'Method overloading defines multiple methods with the same name and distinct parameter lists at compile time. Method overriding redefines a superclass method in a subclass with the same signature at runtime.');
    }
  }
  db.prepare(`
    INSERT INTO results (attempt_id, examination_id, student_id, objective_marks, descriptive_marks, total_marks_obtained, maximum_marks, percentage, passed, descriptive_fully_graded, published)
    VALUES (?, ?, ?, 30, 0, 30, 50, 60.0, 1, 0, 0)
  `).run(attBca, examBca, stBca);

  // Seed Announcements
  const insAnn = db.prepare('INSERT INTO announcements (title, message, course_id, posted_by_user_id) VALUES (?, ?, ?, ?)');
  insAnn.run('Internal Assessment 1 Window Open', 'All IA-1 papers follow the mandatory 50-mark university standard. Objective answers are auto-evaluated; descriptive responses are graded by course faculty.', null, adminUserId);
  insAnn.run('CSE Semester 5 DBMS Assessment Instructions', 'Ensure your answers are saved before clicking Submit. The server timer enforces automatic submission at 00:00.', cEngg, facUser1);

  // Touch unused student ids to keep lint happy
  void stDip; void stBcom; void stMca;
}
