import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { db, hashPassword, initDatabase, verifyPassword } from './server/db.ts';

initDatabase();

const app = express();
app.use(express.json());

const SESSION_SECRET = process.env.SESSION_SECRET || randomBytes(32).toString('hex');
const MIN_EXAM_MARKS = 50;
const MIN_MARKS_MSG = 'An examination must contain a minimum of 50 total marks.';

type UserRole = 'ADMIN' | 'FACULTY' | 'STUDENT';

interface AuthTokenPayload {
  userId: number;
  username: string;
  role: UserRole;
  exp: number;
}

interface AuthedRequest extends Request {
  auth?: AuthTokenPayload;
}

function signToken(payload: Omit<AuthTokenPayload, 'exp'>): string {
  const full: AuthTokenPayload = { ...payload, exp: Date.now() + 12 * 3600 * 1000 };
  const body = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const payload = verifyToken(header.slice(7));
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.auth = payload;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function recalculateResultForAttempt(attemptId: number) {
  const attempt = db.prepare('SELECT * FROM exam_attempts WHERE id = ?').get(attemptId) as {
    id: number;
    examination_id: number;
    student_id: number;
    status: string;
  } | undefined;
  if (!attempt) throw new Error('Attempt not found');

  const exam = db.prepare('SELECT * FROM examinations WHERE id = ?').get(attempt.examination_id) as {
    id: number;
    maximum_marks: number;
    passing_marks: number;
    results_published: number;
  };
  const questions = db.prepare('SELECT id, question_type, marks FROM questions WHERE examination_id = ?').all(exam.id) as Array<{
    id: number;
    question_type: string;
    marks: number;
  }>;
  const answers = db.prepare('SELECT * FROM student_answers WHERE attempt_id = ?').all(attemptId) as Array<{
    id: number;
    question_id: number;
    selected_option_id: number | null;
    answer_text: string | null;
    marks_awarded: number | null;
    evaluated: number;
  }>;

  const ansMap = new Map(answers.map((a) => [a.question_id, a]));
  let objectiveMarks = 0;
  let descriptiveMarks = 0;
  let descriptiveFullyGraded = true;

  for (const q of questions) {
    const ans = ansMap.get(q.id);
    if (q.question_type === 'MCQ' || q.question_type === 'TRUE_FALSE') {
      let awarded = 0;
      if (ans?.selected_option_id) {
        const opt = db.prepare('SELECT is_correct FROM question_options WHERE id = ?').get(ans.selected_option_id) as { is_correct: number } | undefined;
        if (opt && opt.is_correct === 1) {
          awarded = q.marks;
        }
      }
      if (ans) {
        db.prepare('UPDATE student_answers SET marks_awarded = ?, evaluated = 1 WHERE id = ?').run(awarded, ans.id);
      }
      objectiveMarks += awarded;
    } else {
      if (ans && ans.answer_text && ans.answer_text.trim().length > 0) {
        if (ans.evaluated === 1 && ans.marks_awarded !== null) {
          descriptiveMarks += ans.marks_awarded;
        } else {
          descriptiveFullyGraded = false;
        }
      } else if (ans) {
        db.prepare('UPDATE student_answers SET marks_awarded = 0, evaluated = 1 WHERE id = ?').run(ans.id);
      }
    }
  }

  const totalObtained = Math.round((objectiveMarks + descriptiveMarks) * 100) / 100;
  const percentage = exam.maximum_marks > 0 ? Math.round((totalObtained * 10000) / exam.maximum_marks) / 100 : 0;
  const passed = totalObtained >= exam.passing_marks ? 1 : 0;

  const existingResult = db.prepare('SELECT id, published FROM results WHERE attempt_id = ?').get(attemptId) as { id: number; published: number } | undefined;
  if (existingResult) {
    db.prepare(`
      UPDATE results SET objective_marks = ?, descriptive_marks = ?, total_marks_obtained = ?,
      maximum_marks = ?, percentage = ?, passed = ?, descriptive_fully_graded = ?, calculated_at = datetime('now')
      WHERE id = ?
    `).run(objectiveMarks, descriptiveMarks, totalObtained, exam.maximum_marks, percentage, passed, descriptiveFullyGraded ? 1 : 0, existingResult.id);
  } else {
    db.prepare(`
      INSERT INTO results (attempt_id, examination_id, student_id, objective_marks, descriptive_marks, total_marks_obtained, maximum_marks, percentage, passed, descriptive_fully_graded, published)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    `).run(attemptId, exam.id, attempt.student_id, objectiveMarks, descriptiveMarks, totalObtained, exam.maximum_marks, percentage, passed, descriptiveFullyGraded ? 1 : 0);
  }

  if (descriptiveFullyGraded && attempt.status !== 'IN_PROGRESS') {
    db.prepare("UPDATE exam_attempts SET status = 'EVALUATED' WHERE id = ?").run(attemptId);
  }

  return db.prepare('SELECT * FROM results WHERE attempt_id = ?').get(attemptId);
}

// ==================== PUBLIC METADATA & AUTH ====================
app.get('/api/public/metadata', (_req: Request, res: Response) => {
  const courses = db.prepare('SELECT * FROM courses ORDER BY name').all();
  const departments = db.prepare('SELECT * FROM departments ORDER BY name').all();
  const branches = db.prepare('SELECT * FROM branches ORDER BY name').all();
  const semesters = db.prepare('SELECT * FROM semesters ORDER BY semester_number').all();
  const academicYears = db.prepare('SELECT * FROM academic_years ORDER BY year_label').all();
  res.json({ courses, departments, branches, semesters, academicYears });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    res.status(400).json({ error: 'Username and password are required.' });
    return;
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username.trim()) as {
    id: number;
    username: string;
    email: string;
    password_hash: string;
    full_name: string;
    role: UserRole;
    active: number;
  } | undefined;

  if (!user || user.active !== 1 || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid username or password.' });
    return;
  }

  const token = signToken({ userId: user.id, username: user.username, role: user.role });
  res.json({
    token,
    user: { id: user.id, username: user.username, email: user.email, fullName: user.full_name, role: user.role },
  });
});

app.post('/api/auth/register', (req: Request, res: Response) => {
  const { fullName, username, email, password, registrationNumber, courseId, branchId, semesterId, academicYearId, phone } = req.body ?? {};
  if (!fullName || !username || !email || !password || !registrationNumber || !courseId || !branchId || !semesterId || !academicYearId) {
    res.status(400).json({ error: 'All required registration fields must be completed.' });
    return;
  }
  if (String(password).length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const dupUser = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(String(username).trim(), String(email).trim());
  if (dupUser) {
    res.status(400).json({ error: 'Username or email is already registered.' });
    return;
  }
  const dupReg = db.prepare('SELECT id FROM students WHERE registration_number = ?').get(String(registrationNumber).trim().toUpperCase());
  if (dupReg) {
    res.status(400).json({ error: 'Registration number already exists.' });
    return;
  }

  const userId = Number(db.prepare(
    "INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, 'STUDENT')"
  ).run(String(username).trim(), String(email).trim(), hashPassword(String(password)), String(fullName).trim()).lastInsertRowid);

  const studentId = Number(db.prepare(
    'INSERT INTO students (user_id, registration_number, course_id, branch_id, semester_id, academic_year_id, phone) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(userId, String(registrationNumber).trim().toUpperCase(), Number(courseId), Number(branchId), Number(semesterId), Number(academicYearId), phone ? String(phone) : null).lastInsertRowid);

  const subjects = db.prepare(
    'SELECT id FROM subjects WHERE course_id = ? AND branch_id = ? AND semester_id = ?'
  ).all(Number(courseId), Number(branchId), Number(semesterId)) as Array<{ id: number }>;

  const insEnroll = db.prepare('INSERT OR IGNORE INTO enrollments (student_id, subject_id, academic_year_id) VALUES (?, ?, ?)');
  for (const s of subjects) {
    insEnroll.run(studentId, s.id, Number(academicYearId));
  }

  const token = signToken({ userId, username: String(username).trim(), role: 'STUDENT' });
  res.status(201).json({
    token,
    user: { id: userId, username: String(username).trim(), email: String(email).trim(), fullName: String(fullName).trim(), role: 'STUDENT' },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = db.prepare('SELECT id, username, email, full_name, role FROM users WHERE id = ?').get(req.auth!.userId) as {
    id: number; username: string; email: string; full_name: string; role: UserRole;
  } | undefined;
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ id: user.id, username: user.username, email: user.email, fullName: user.full_name, role: user.role });
});

// ==================== ADMIN ROUTES ====================
app.get('/api/admin/overview', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const courseId = req.query.courseId ? Number(req.query.courseId) : null;
  const semesterId = req.query.semesterId ? Number(req.query.semesterId) : null;
  const query = typeof req.query.query === 'string' && req.query.query.trim() ? `%${req.query.query.trim()}%` : null;

  const courses = db.prepare('SELECT * FROM courses ORDER BY name').all();
  const departments = db.prepare('SELECT * FROM departments ORDER BY name').all();
  const branches = db.prepare(`
    SELECT b.*, c.name AS course_name, c.code AS course_code, d.name AS department_name
    FROM branches b JOIN courses c ON b.course_id = c.id LEFT JOIN departments d ON b.department_id = d.id
    ORDER BY c.name, b.name
  `).all();
  const semesters = db.prepare('SELECT * FROM semesters ORDER BY semester_number').all();
  const academicYears = db.prepare('SELECT * FROM academic_years ORDER BY year_label').all();
  const subjects = db.prepare(`
    SELECT s.*, c.name AS course_name, c.code AS course_code, b.name AS branch_name, b.code AS branch_code, sem.label AS semester_label
    FROM subjects s
    JOIN courses c ON s.course_id = c.id
    JOIN branches b ON s.branch_id = b.id
    JOIN semesters sem ON s.semester_id = sem.id
    ORDER BY c.code, sem.semester_number, s.code
  `).all();

  const faculties = db.prepare(`
    SELECT f.*, u.full_name, u.username, u.email, d.name AS department_name
    FROM faculty f JOIN users u ON f.user_id = u.id LEFT JOIN departments d ON f.department_id = d.id
    ORDER BY u.full_name
  `).all();

  const facultyAssignments = db.prepare(`
    SELECT fs.id, f.id AS faculty_id, u.full_name AS faculty_name, f.employee_code, s.id AS subject_id, s.code AS subject_code, s.name AS subject_name, ay.year_label
    FROM faculty_subjects fs
    JOIN faculty f ON fs.faculty_id = f.id
    JOIN users u ON f.user_id = u.id
    JOIN subjects s ON fs.subject_id = s.id
    JOIN academic_years ay ON fs.academic_year_id = ay.id
    ORDER BY u.full_name, s.code
  `).all();

  const students = db.prepare(`
    SELECT st.*, u.full_name, u.username, u.email, c.name AS course_name, c.code AS course_code,
           b.name AS branch_name, b.code AS branch_code, sem.label AS semester_label, ay.year_label
    FROM students st
    JOIN users u ON st.user_id = u.id
    JOIN courses c ON st.course_id = c.id
    JOIN branches b ON st.branch_id = b.id
    JOIN semesters sem ON st.semester_id = sem.id
    JOIN academic_years ay ON st.academic_year_id = ay.id
    WHERE (? IS NULL OR st.course_id = ?)
      AND (? IS NULL OR st.semester_id = ?)
      AND (? IS NULL OR u.full_name LIKE ? OR st.registration_number LIKE ?)
    ORDER BY st.registration_number
  `).all(courseId, courseId, semesterId, semesterId, query, query, query);

  const examinations = db.prepare(`
    SELECT e.*, s.name AS subject_name, s.code AS subject_code, c.code AS course_code, sem.label AS semester_label,
           COALESCE((SELECT SUM(q.marks) FROM questions q WHERE q.examination_id = e.id), 0) AS total_question_marks,
           (SELECT COUNT(*) FROM questions q WHERE q.examination_id = e.id) AS question_count
    FROM examinations e
    JOIN subjects s ON e.subject_id = s.id
    JOIN courses c ON s.course_id = c.id
    JOIN semesters sem ON s.semester_id = sem.id
    ORDER BY e.start_time DESC
  `).all();

  const results = db.prepare(`
    SELECT r.*, st.registration_number, u.full_name AS student_name, c.name AS course_name, c.code AS course_code,
           sem.label AS semester_label, e.title AS exam_title, s.name AS subject_name, s.code AS subject_code
    FROM results r
    JOIN students st ON r.student_id = st.id
    JOIN users u ON st.user_id = u.id
    JOIN courses c ON st.course_id = c.id
    JOIN semesters sem ON st.semester_id = sem.id
    JOIN examinations e ON r.examination_id = e.id
    JOIN subjects s ON e.subject_id = s.id
    ORDER BY r.calculated_at DESC
  `).all();

  const coursePerformance = db.prepare(`
    SELECT c.code AS course_code, c.name AS course_name, COUNT(r.id) AS attempts,
           ROUND(AVG(r.percentage), 1) AS avg_percentage,
           SUM(CASE WHEN r.passed = 1 THEN 1 ELSE 0 END) AS pass_count
    FROM courses c
    LEFT JOIN students st ON st.course_id = c.id
    LEFT JOIN results r ON r.student_id = st.id
    GROUP BY c.id
    ORDER BY c.code
  `).all();

  const announcements = db.prepare(`
    SELECT a.*, c.name AS course_name, u.full_name AS posted_by_name
    FROM announcements a
    LEFT JOIN courses c ON a.course_id = c.id
    LEFT JOIN users u ON a.posted_by_user_id = u.id
    ORDER BY a.posted_at DESC
  `).all();

  res.json({
    stats: {
      students: (db.prepare('SELECT COUNT(*) as c FROM students').get() as { c: number }).c,
      faculty: (db.prepare('SELECT COUNT(*) as c FROM faculty').get() as { c: number }).c,
      courses: courses.length,
      subjects: subjects.length,
      examinations: examinations.length,
    },
    courses, departments, branches, semesters, academicYears, subjects,
    faculties, facultyAssignments, students, examinations, results, coursePerformance, announcements,
  });
});

app.post('/api/admin/courses', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const { name, code, programCategory, durationSemesters } = req.body ?? {};
  if (!name || !code || !programCategory) {
    res.status(400).json({ error: 'Course name, code, and category are required.' });
    return;
  }
  try {
    const info = db.prepare('INSERT INTO courses (name, code, program_category, duration_semesters) VALUES (?, ?, ?, ?)')
      .run(String(name).trim(), String(code).trim().toUpperCase(), String(programCategory).trim(), Number(durationSemesters) || 6);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(400).json({ error: 'Course name or code already exists.' });
  }
});

app.delete('/api/admin/courses/:id', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const refs = (db.prepare('SELECT COUNT(*) as c FROM branches WHERE course_id = ?').get(id) as { c: number }).c +
               (db.prepare('SELECT COUNT(*) as c FROM students WHERE course_id = ?').get(id) as { c: number }).c;
  if (refs > 0) {
    res.status(400).json({ error: 'Cannot remove course with active branches or enrolled students.' });
    return;
  }
  db.prepare('DELETE FROM courses WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.post('/api/admin/departments', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const { name, code } = req.body ?? {};
  if (!name || !code) { res.status(400).json({ error: 'Department name and code required.' }); return; }
  try {
    const info = db.prepare('INSERT INTO departments (name, code) VALUES (?, ?)').run(String(name).trim(), String(code).trim().toUpperCase());
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(400).json({ error: 'Department already exists.' });
  }
});

app.post('/api/admin/branches', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const { name, code, courseId, departmentId } = req.body ?? {};
  if (!name || !code || !courseId) { res.status(400).json({ error: 'Branch name, code, and course are required.' }); return; }
  try {
    const info = db.prepare('INSERT INTO branches (name, code, course_id, department_id) VALUES (?, ?, ?, ?)')
      .run(String(name).trim(), String(code).trim().toUpperCase(), Number(courseId), departmentId ? Number(departmentId) : null);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(400).json({ error: 'Branch code already exists for this course.' });
  }
});

app.post('/api/admin/semesters', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const { semesterNumber, label } = req.body ?? {};
  if (!semesterNumber || !label) { res.status(400).json({ error: 'Semester number and label required.' }); return; }
  try {
    const info = db.prepare('INSERT INTO semesters (semester_number, label) VALUES (?, ?)').run(Number(semesterNumber), String(label).trim());
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(400).json({ error: 'Semester already exists.' });
  }
});

app.post('/api/admin/academic-years', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const { yearLabel, currentYear } = req.body ?? {};
  if (!yearLabel) { res.status(400).json({ error: 'Academic year label required.' }); return; }
  try {
    if (currentYear) db.prepare('UPDATE academic_years SET current_year = 0').run();
    const info = db.prepare('INSERT INTO academic_years (year_label, current_year) VALUES (?, ?)').run(String(yearLabel).trim(), currentYear ? 1 : 0);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(400).json({ error: 'Academic year already exists.' });
  }
});

app.post('/api/admin/subjects', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const { name, code, credits, courseId, branchId, semesterId } = req.body ?? {};
  if (!name || !code || !courseId || !branchId || !semesterId) {
    res.status(400).json({ error: 'All subject fields are required.' });
    return;
  }
  try {
    const info = db.prepare('INSERT INTO subjects (name, code, credits, course_id, branch_id, semester_id) VALUES (?, ?, ?, ?, ?, ?)')
      .run(String(name).trim(), String(code).trim().toUpperCase(), Number(credits) || 4, Number(courseId), Number(branchId), Number(semesterId));
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  } catch {
    res.status(400).json({ error: 'Subject code already exists.' });
  }
});

app.delete('/api/admin/subjects/:id', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const exams = (db.prepare('SELECT COUNT(*) as c FROM examinations WHERE subject_id = ?').get(id) as { c: number }).c;
  if (exams > 0) {
    res.status(400).json({ error: 'Cannot delete subject linked to existing examinations.' });
    return;
  }
  db.prepare('DELETE FROM subjects WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.post('/api/admin/faculty', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const { fullName, username, email, password, employeeCode, designation, departmentId } = req.body ?? {};
  if (!fullName || !username || !email || !password || !employeeCode) {
    res.status(400).json({ error: 'All faculty fields are required.' });
    return;
  }
  try {
    const uid = Number(db.prepare("INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, 'FACULTY')")
      .run(String(username).trim(), String(email).trim(), hashPassword(String(password)), String(fullName).trim()).lastInsertRowid);
    const fid = Number(db.prepare('INSERT INTO faculty (user_id, employee_code, designation, department_id) VALUES (?, ?, ?, ?)')
      .run(uid, String(employeeCode).trim().toUpperCase(), String(designation || 'Assistant Professor').trim(), departmentId ? Number(departmentId) : null).lastInsertRowid);
    res.status(201).json({ id: fid });
  } catch {
    res.status(400).json({ error: 'Username, email, or employee code already exists.' });
  }
});

app.post('/api/admin/assign-faculty', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const { facultyId, subjectId, academicYearId } = req.body ?? {};
  if (!facultyId || !subjectId || !academicYearId) {
    res.status(400).json({ error: 'Faculty, subject, and academic year are required.' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO faculty_subjects (faculty_id, subject_id, academic_year_id) VALUES (?, ?, ?)')
    .run(Number(facultyId), Number(subjectId), Number(academicYearId));
  res.status(201).json({ ok: true });
});

app.post('/api/admin/students', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const { fullName, username, email, password, registrationNumber, courseId, branchId, semesterId, academicYearId, phone } = req.body ?? {};
  if (!fullName || !username || !email || !password || !registrationNumber || !courseId || !branchId || !semesterId || !academicYearId) {
    res.status(400).json({ error: 'All student fields are required.' });
    return;
  }
  try {
    const uid = Number(db.prepare("INSERT INTO users (username, email, password_hash, full_name, role) VALUES (?, ?, ?, ?, 'STUDENT')")
      .run(String(username).trim(), String(email).trim(), hashPassword(String(password)), String(fullName).trim()).lastInsertRowid);
    const sid = Number(db.prepare('INSERT INTO students (user_id, registration_number, course_id, branch_id, semester_id, academic_year_id, phone) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid, String(registrationNumber).trim().toUpperCase(), Number(courseId), Number(branchId), Number(semesterId), Number(academicYearId), phone ? String(phone) : null).lastInsertRowid);
    const subjs = db.prepare('SELECT id FROM subjects WHERE course_id = ? AND branch_id = ? AND semester_id = ?').all(Number(courseId), Number(branchId), Number(semesterId)) as Array<{ id: number }>;
    const insEnroll = db.prepare('INSERT OR IGNORE INTO enrollments (student_id, subject_id, academic_year_id) VALUES (?, ?, ?)');
    for (const s of subjs) insEnroll.run(sid, s.id, Number(academicYearId));
    res.status(201).json({ id: sid });
  } catch {
    res.status(400).json({ error: 'Username, email, or registration number already exists.' });
  }
});

app.delete('/api/admin/students/:id', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const attempts = (db.prepare('SELECT COUNT(*) as c FROM exam_attempts WHERE student_id = ?').get(id) as { c: number }).c;
  if (attempts > 0) {
    res.status(400).json({ error: 'Cannot delete student who has examination attempt records.' });
    return;
  }
  const st = db.prepare('SELECT user_id FROM students WHERE id = ?').get(id) as { user_id: number } | undefined;
  if (st) {
    db.prepare('DELETE FROM students WHERE id = ?').run(id);
    db.prepare('DELETE FROM users WHERE id = ?').run(st.user_id);
  }
  res.json({ ok: true });
});

app.post('/api/admin/announcements', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const { title, message, courseId } = req.body ?? {};
  if (!title || !message) { res.status(400).json({ error: 'Title and message are required.' }); return; }
  db.prepare('INSERT INTO announcements (title, message, course_id, posted_by_user_id) VALUES (?, ?, ?, ?)')
    .run(String(title).trim(), String(message).trim(), courseId ? Number(courseId) : null, req.auth!.userId);
  res.status(201).json({ ok: true });
});

app.get('/api/admin/reports/csv', requireAuth, requireRole('ADMIN'), (req: AuthedRequest, res: Response) => {
  const examId = req.query.examId ? Number(req.query.examId) : null;
  const rows = db.prepare(`
    SELECT st.registration_number, u.full_name, c.name AS course_name, sem.label AS semester_label,
           e.title AS exam_title, s.name AS subject_name, r.objective_marks, r.descriptive_marks,
           r.total_marks_obtained, r.maximum_marks, r.percentage, r.passed, r.published
    FROM results r
    JOIN students st ON r.student_id = st.id
    JOIN users u ON st.user_id = u.id
    JOIN courses c ON st.course_id = c.id
    JOIN semesters sem ON st.semester_id = sem.id
    JOIN examinations e ON r.examination_id = e.id
    JOIN subjects s ON e.subject_id = s.id
    WHERE (? IS NULL OR r.examination_id = ?)
    ORDER BY r.total_marks_obtained DESC
  `).all(examId, examId) as Array<Record<string, unknown>>;

  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    'Registration No,Student Name,Course,Semester,Examination,Subject,Objective Marks,Descriptive Marks,Total Obtained,Maximum Marks,Percentage,Status,Published',
    ...rows.map((r) => [
      esc(r.registration_number), esc(r.full_name), esc(r.course_name), esc(r.semester_label),
      esc(r.exam_title), esc(r.subject_name), r.objective_marks, r.descriptive_marks,
      r.total_marks_obtained, r.maximum_marks, `${r.percentage}%`,
      r.passed ? 'PASS' : 'FAIL', r.published ? 'Published' : 'Pending',
    ].join(',')),
  ];
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="examination-report.csv"');
  res.send(lines.join('\n'));
});

// ==================== FACULTY ROUTES ====================
function getFacultyForUser(userId: number) {
  return db.prepare(`
    SELECT f.*, u.full_name, u.email, d.name AS department_name
    FROM faculty f JOIN users u ON f.user_id = u.id LEFT JOIN departments d ON f.department_id = d.id
    WHERE f.user_id = ?
  `).get(userId) as { id: number; user_id: number; employee_code: string; designation: string; full_name: string; email: string; department_name: string | null } | undefined;
}

app.get('/api/faculty/dashboard', requireAuth, requireRole('FACULTY'), (req: AuthedRequest, res: Response) => {
  const faculty = getFacultyForUser(req.auth!.userId);
  if (!faculty) { res.status(404).json({ error: 'Faculty profile not found.' }); return; }

  const assignedSubjects = db.prepare(`
    SELECT s.*, c.name AS course_name, c.code AS course_code, b.name AS branch_name, b.code AS branch_code,
           sem.label AS semester_label, ay.id AS academic_year_id, ay.year_label
    FROM faculty_subjects fs
    JOIN subjects s ON fs.subject_id = s.id
    JOIN courses c ON s.course_id = c.id
    JOIN branches b ON s.branch_id = b.id
    JOIN semesters sem ON s.semester_id = sem.id
    JOIN academic_years ay ON fs.academic_year_id = ay.id
    WHERE fs.faculty_id = ?
    ORDER BY s.code
  `).all(faculty.id);

  const examinations = db.prepare(`
    SELECT e.*, s.name AS subject_name, s.code AS subject_code, c.code AS course_code, sem.label AS semester_label,
           COALESCE((SELECT SUM(q.marks) FROM questions q WHERE q.examination_id = e.id), 0) AS total_question_marks,
           (SELECT COUNT(*) FROM questions q WHERE q.examination_id = e.id) AS question_count,
           (SELECT COUNT(*) FROM exam_attempts a WHERE a.examination_id = e.id) AS submission_count
    FROM examinations e
    JOIN subjects s ON e.subject_id = s.id
    JOIN courses c ON s.course_id = c.id
    JOIN semesters sem ON s.semester_id = sem.id
    WHERE e.subject_id IN (SELECT subject_id FROM faculty_subjects WHERE faculty_id = ?)
    ORDER BY e.start_time DESC
  `).all(faculty.id);

  const students = db.prepare(`
    SELECT DISTINCT st.id, st.registration_number, u.full_name, u.email, c.code AS course_code, b.code AS branch_code, sem.label AS semester_label
    FROM students st
    JOIN users u ON st.user_id = u.id
    JOIN courses c ON st.course_id = c.id
    JOIN branches b ON st.branch_id = b.id
    JOIN semesters sem ON st.semester_id = sem.id
    JOIN enrollments en ON en.student_id = st.id
    WHERE en.subject_id IN (SELECT subject_id FROM faculty_subjects WHERE faculty_id = ?)
    ORDER BY st.registration_number
  `).all(faculty.id);

  const academicYears = db.prepare('SELECT * FROM academic_years ORDER BY year_label').all();
  const announcements = db.prepare('SELECT a.*, u.full_name AS posted_by_name FROM announcements a LEFT JOIN users u ON a.posted_by_user_id = u.id ORDER BY a.posted_at DESC').all();

  res.json({ faculty, assignedSubjects, examinations, students, academicYears, announcements });
});

app.post('/api/faculty/examinations', requireAuth, requireRole('FACULTY', 'ADMIN'), (req: AuthedRequest, res: Response) => {
  const {
    title, examType, subjectId, academicYearId, startTime, closingTime,
    durationMinutes, maximumMarks, passingMarks, targetQuestionCount,
    randomizeQuestions, randomizeOptions, instructions,
  } = req.body ?? {};

  const maxM = Number(maximumMarks);
  if (!Number.isFinite(maxM) || maxM < MIN_EXAM_MARKS) {
    res.status(400).json({ error: MIN_MARKS_MSG });
    return;
  }
  const passM = Number(passingMarks);
  if (!Number.isFinite(passM) || passM <= 0 || passM > maxM) {
    res.status(400).json({ error: 'Passing marks must be between 1 and maximum marks.' });
    return;
  }
  if (!title || !examType || !subjectId || !academicYearId || !startTime || !closingTime) {
    res.status(400).json({ error: 'All examination schedule fields are required.' });
    return;
  }
  if (new Date(closingTime).getTime() <= new Date(startTime).getTime()) {
    res.status(400).json({ error: 'Closing time must be after examination start time.' });
    return;
  }

  let creatorId: number | null = null;
  if (req.auth!.role === 'FACULTY') {
    const faculty = getFacultyForUser(req.auth!.userId);
    if (!faculty) { res.status(403).json({ error: 'Faculty profile missing.' }); return; }
    const assigned = db.prepare('SELECT id FROM faculty_subjects WHERE faculty_id = ? AND subject_id = ?').get(faculty.id, Number(subjectId));
    if (!assigned) { res.status(403).json({ error: 'You are not assigned to this subject.' }); return; }
    creatorId = faculty.id;
  }

  const info = db.prepare(`
    INSERT INTO examinations (title, exam_type, subject_id, academic_year_id, created_by_faculty_id, start_time, closing_time, duration_minutes, maximum_marks, passing_marks, target_question_count, randomize_questions, randomize_options, published, results_published, instructions)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
  `).run(
    String(title).trim(), String(examType), Number(subjectId), Number(academicYearId), creatorId,
    new Date(startTime).toISOString(), new Date(closingTime).toISOString(),
    Math.max(10, Number(durationMinutes) || 60), maxM, passM, Math.max(1, Number(targetQuestionCount) || 10),
    randomizeQuestions === false ? 0 : 1, randomizeOptions === false ? 0 : 1, instructions ? String(instructions).trim() : null
  );

  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.get('/api/faculty/examinations/:id', requireAuth, requireRole('FACULTY', 'ADMIN'), (req: AuthedRequest, res: Response) => {
  const examId = Number(req.params.id);
  const exam = db.prepare(`
    SELECT e.*, s.name AS subject_name, s.code AS subject_code
    FROM examinations e JOIN subjects s ON e.subject_id = s.id WHERE e.id = ?
  `).get(examId) as { id: number; subject_id: number; maximum_marks: number; published: number } | undefined;
  if (!exam) { res.status(404).json({ error: 'Examination not found.' }); return; }

  const questions = db.prepare('SELECT * FROM questions WHERE examination_id = ? ORDER BY id ASC').all(examId) as Array<{ id: number }>;
  const enrichedQuestions = questions.map((q) => ({
    ...q,
    options: db.prepare('SELECT * FROM question_options WHERE question_id = ? ORDER BY option_order').all(q.id),
  }));
  const bankQuestions = db.prepare('SELECT * FROM questions WHERE subject_id = ? AND examination_id IS NULL ORDER BY id DESC').all(exam.subject_id);

  res.json({ exam, questions: enrichedQuestions, bankQuestions });
});

app.post('/api/faculty/examinations/:id/questions', requireAuth, requireRole('FACULTY', 'ADMIN'), (req: AuthedRequest, res: Response) => {
  const examId = Number(req.params.id);
  const exam = db.prepare('SELECT * FROM examinations WHERE id = ?').get(examId) as { id: number; subject_id: number; maximum_marks: number; published: number } | undefined;
  if (!exam) { res.status(404).json({ error: 'Examination not found.' }); return; }

  const { questionType, questionText, topic, difficultyLevel, marks, optionA, optionB, optionC, optionD, correctOption, referenceExplanation } = req.body ?? {};
  const qMarks = Number(marks);
  if (!questionText || !topic || !questionType || !Number.isFinite(qMarks) || qMarks < 1) {
    res.status(400).json({ error: 'Question text, topic, type, and positive marks are required.' });
    return;
  }

  const currentSum = (db.prepare('SELECT COALESCE(SUM(marks), 0) AS total FROM questions WHERE examination_id = ?').get(examId) as { total: number }).total;
  if (currentSum + qMarks > exam.maximum_marks) {
    res.status(400).json({ error: `Adding ${qMarks} marks exceeds examination maximum marks (${exam.maximum_marks}). Remaining marks allowed: ${exam.maximum_marks - currentSum}.` });
    return;
  }

  let corrText: string | null = null;
  if (questionType === 'MCQ') {
    const opts = [optionA, optionB, optionC, optionD];
    if (opts.some((o) => !o || !String(o).trim())) {
      res.status(400).json({ error: 'All four options (A, B, C, D) are required for MCQ.' });
      return;
    }
    const keys = ['A', 'B', 'C', 'D'];
    const idx = keys.indexOf(String(correctOption || 'A').toUpperCase());
    if (idx === -1) { res.status(400).json({ error: 'Select valid correct option A, B, C, or D.' }); return; }
    corrText = String(opts[idx]).trim();
    const qid = Number(db.prepare(`
      INSERT INTO questions (examination_id, subject_id, question_type, question_text, topic, difficulty_level, marks, correct_answer, reference_explanation)
      VALUES (?, ?, 'MCQ', ?, ?, ?, ?, ?, ?)
    `).run(examId, exam.subject_id, String(questionText).trim(), String(topic).trim(), String(difficultyLevel || 'MEDIUM'), qMarks, corrText, referenceExplanation ? String(referenceExplanation).trim() : null).lastInsertRowid);

    const insOpt = db.prepare('INSERT INTO question_options (question_id, option_text, option_order, is_correct) VALUES (?, ?, ?, ?)');
    opts.forEach((o, i) => insOpt.run(qid, String(o).trim(), i + 1, i === idx ? 1 : 0));
    res.status(201).json({ id: qid });
    return;
  }

  if (questionType === 'TRUE_FALSE') {
    const isTrue = String(correctOption || 'TRUE').toUpperCase() === 'TRUE';
    corrText = isTrue ? 'True' : 'False';
    const qid = Number(db.prepare(`
      INSERT INTO questions (examination_id, subject_id, question_type, question_text, topic, difficulty_level, marks, correct_answer, reference_explanation)
      VALUES (?, ?, 'TRUE_FALSE', ?, ?, ?, ?, ?, ?)
    `).run(examId, exam.subject_id, String(questionText).trim(), String(topic).trim(), String(difficultyLevel || 'EASY'), qMarks, corrText, referenceExplanation ? String(referenceExplanation).trim() : null).lastInsertRowid);

    db.prepare('INSERT INTO question_options (question_id, option_text, option_order, is_correct) VALUES (?, ?, 1, ?)').run(qid, 'True', isTrue ? 1 : 0);
    db.prepare('INSERT INTO question_options (question_id, option_text, option_order, is_correct) VALUES (?, ?, 2, ?)').run(qid, 'False', !isTrue ? 1 : 0);
    res.status(201).json({ id: qid });
    return;
  }

  const qid = Number(db.prepare(`
    INSERT INTO questions (examination_id, subject_id, question_type, question_text, topic, difficulty_level, marks, correct_answer, reference_explanation)
    VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?)
  `).run(examId, exam.subject_id, String(questionType), String(questionText).trim(), String(topic).trim(), String(difficultyLevel || 'HARD'), qMarks, referenceExplanation ? String(referenceExplanation).trim() : null).lastInsertRowid);
  res.status(201).json({ id: qid });
});

app.post('/api/faculty/examinations/:id/auto-populate', requireAuth, requireRole('FACULTY', 'ADMIN'), (req: AuthedRequest, res: Response) => {
  const examId = Number(req.params.id);
  const exam = db.prepare('SELECT * FROM examinations WHERE id = ?').get(examId) as { id: number; subject_id: number; maximum_marks: number } | undefined;
  if (!exam) { res.status(404).json({ error: 'Examination not found.' }); return; }

  let currentSum = (db.prepare('SELECT COALESCE(SUM(marks), 0) AS total FROM questions WHERE examination_id = ?').get(examId) as { total: number }).total;
  const bank = shuffleArray(db.prepare('SELECT * FROM questions WHERE subject_id = ? AND examination_id IS NULL').all(exam.subject_id) as Array<{
    id: number; question_type: string; question_text: string; topic: string; difficulty_level: string; marks: number; correct_answer: string | null; reference_explanation: string | null;
  }>);

  let added = 0;
  for (const bq of bank) {
    if (currentSum + bq.marks <= exam.maximum_marks) {
      const newQid = Number(db.prepare(`
        INSERT INTO questions (examination_id, subject_id, question_type, question_text, topic, difficulty_level, marks, correct_answer, reference_explanation)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(examId, exam.subject_id, bq.question_type, bq.question_text, bq.topic, bq.difficulty_level, bq.marks, bq.correct_answer, bq.reference_explanation).lastInsertRowid);

      const opts = db.prepare('SELECT * FROM question_options WHERE question_id = ? ORDER BY option_order').all(bq.id) as Array<{ option_text: string; option_order: number; is_correct: number }>;
      for (const o of opts) {
        db.prepare('INSERT INTO question_options (question_id, option_text, option_order, is_correct) VALUES (?, ?, ?, ?)').run(newQid, o.option_text, o.option_order, o.is_correct);
      }
      currentSum += bq.marks;
      added++;
    }
  }
  res.json({ added, totalMarks: currentSum });
});

app.delete('/api/faculty/questions/:id', requireAuth, requireRole('FACULTY', 'ADMIN'), (req: AuthedRequest, res: Response) => {
  const qId = Number(req.params.id);
  const q = db.prepare('SELECT examination_id FROM questions WHERE id = ?').get(qId) as { examination_id: number | null } | undefined;
  if (q?.examination_id) {
    const exam = db.prepare('SELECT published FROM examinations WHERE id = ?').get(q.examination_id) as { published: number } | undefined;
    if (exam?.published === 1) {
      res.status(400).json({ error: 'Cannot delete questions from a published examination.' });
      return;
    }
  }
  db.prepare('DELETE FROM questions WHERE id = ?').run(qId);
  res.json({ ok: true });
});

app.post('/api/faculty/examinations/:id/publish', requireAuth, requireRole('FACULTY', 'ADMIN'), (req: AuthedRequest, res: Response) => {
  const examId = Number(req.params.id);
  const exam = db.prepare('SELECT * FROM examinations WHERE id = ?').get(examId) as { id: number; maximum_marks: number } | undefined;
  if (!exam) { res.status(404).json({ error: 'Examination not found.' }); return; }

  const totalQuestionMarks = (db.prepare('SELECT COALESCE(SUM(marks), 0) AS total FROM questions WHERE examination_id = ?').get(examId) as { total: number }).total;
  if (exam.maximum_marks < MIN_EXAM_MARKS || totalQuestionMarks < MIN_EXAM_MARKS) {
    res.status(400).json({ error: MIN_MARKS_MSG });
    return;
  }
  if (totalQuestionMarks !== exam.maximum_marks) {
    res.status(400).json({ error: `Total question marks (${totalQuestionMarks}) must equal examination maximum marks (${exam.maximum_marks}).` });
    return;
  }

  db.prepare('UPDATE examinations SET published = 1 WHERE id = ?').run(examId);
  res.json({ ok: true });
});

app.get('/api/faculty/examinations/:id/submissions', requireAuth, requireRole('FACULTY', 'ADMIN'), (req: AuthedRequest, res: Response) => {
  const examId = Number(req.params.id);
  const exam = db.prepare('SELECT e.*, s.name AS subject_name, s.code AS subject_code FROM examinations e JOIN subjects s ON e.subject_id = s.id WHERE e.id = ?').get(examId);
  if (!exam) { res.status(404).json({ error: 'Examination not found.' }); return; }

  const submissions = db.prepare(`
    SELECT a.id AS attempt_id, a.started_at, a.submitted_at, a.status,
           st.registration_number, u.full_name AS student_name,
           r.objective_marks, r.descriptive_marks, r.total_marks_obtained, r.maximum_marks,
           r.percentage, r.passed, r.descriptive_fully_graded, r.published
    FROM exam_attempts a
    JOIN students st ON a.student_id = st.id
    JOIN users u ON st.user_id = u.id
    LEFT JOIN results r ON r.attempt_id = a.id
    WHERE a.examination_id = ?
    ORDER BY a.submitted_at DESC
  `).all(examId);

  res.json({ exam, submissions });
});

app.get('/api/faculty/attempts/:attemptId', requireAuth, requireRole('FACULTY', 'ADMIN'), (req: AuthedRequest, res: Response) => {
  const attemptId = Number(req.params.attemptId);
  const attempt = db.prepare(`
    SELECT a.*, e.title AS exam_title, e.maximum_marks, st.registration_number, u.full_name AS student_name
    FROM exam_attempts a
    JOIN examinations e ON a.examination_id = e.id
    JOIN students st ON a.student_id = st.id
    JOIN users u ON st.user_id = u.id
    WHERE a.id = ?
  `).get(attemptId) as { id: number; examination_id: number } | undefined;
  if (!attempt) { res.status(404).json({ error: 'Attempt not found.' }); return; }

  const questions = db.prepare('SELECT * FROM questions WHERE examination_id = ? ORDER BY id').all(attempt.examination_id) as Array<{
    id: number; question_type: string; question_text: string; topic: string; marks: number; reference_explanation: string | null;
  }>;

  const answers = questions.map((q) => {
    const sa = db.prepare(`
      SELECT sa.*, qo.option_text AS selected_option_text
      FROM student_answers sa
      LEFT JOIN question_options qo ON sa.selected_option_id = qo.id
      WHERE sa.attempt_id = ? AND sa.question_id = ?
    `).get(attemptId, q.id) as Record<string, unknown> | undefined;
    return { question: q, answer: sa || null };
  });

  const result = db.prepare('SELECT * FROM results WHERE attempt_id = ?').get(attemptId);
  res.json({ attempt, answers, result });
});

app.post('/api/faculty/answers/:answerId/grade', requireAuth, requireRole('FACULTY', 'ADMIN'), (req: AuthedRequest, res: Response) => {
  const answerId = Number(req.params.answerId);
  const { marksAwarded, remarks } = req.body ?? {};
  const sa = db.prepare(`
    SELECT sa.*, q.question_type, q.marks AS max_marks
    FROM student_answers sa JOIN questions q ON sa.question_id = q.id
    WHERE sa.id = ?
  `).get(answerId) as { id: number; attempt_id: number; question_type: string; max_marks: number } | undefined;

  if (!sa) { res.status(404).json({ error: 'Student answer not found.' }); return; }
  if (sa.question_type === 'MCQ' || sa.question_type === 'TRUE_FALSE') {
    res.status(400).json({ error: 'Objective answers are automatically evaluated.' });
    return;
  }
  const m = Number(marksAwarded);
  if (!Number.isFinite(m) || m < 0 || m > sa.max_marks) {
    res.status(400).json({ error: `Marks awarded must be between 0 and ${sa.max_marks}.` });
    return;
  }

  db.prepare('UPDATE student_answers SET marks_awarded = ?, faculty_remarks = ?, evaluated = 1 WHERE id = ?')
    .run(m, remarks ? String(remarks).trim() : null, answerId);
  const updatedResult = recalculateResultForAttempt(sa.attempt_id);
  res.json({ result: updatedResult });
});

app.post('/api/faculty/examinations/:id/publish-results', requireAuth, requireRole('FACULTY', 'ADMIN'), (req: AuthedRequest, res: Response) => {
  const examId = Number(req.params.id);
  db.prepare("UPDATE results SET published = 1, published_at = datetime('now') WHERE examination_id = ?").run(examId);
  db.prepare('UPDATE examinations SET results_published = 1 WHERE id = ?').run(examId);
  res.json({ ok: true });
});

app.post('/api/faculty/announcements', requireAuth, requireRole('FACULTY'), (req: AuthedRequest, res: Response) => {
  const { title, message, courseId } = req.body ?? {};
  if (!title || !message) { res.status(400).json({ error: 'Title and message are required.' }); return; }
  db.prepare('INSERT INTO announcements (title, message, course_id, posted_by_user_id) VALUES (?, ?, ?, ?)')
    .run(String(title).trim(), String(message).trim(), courseId ? Number(courseId) : null, req.auth!.userId);
  res.status(201).json({ ok: true });
});

// ==================== STUDENT ROUTES ====================
function getStudentForUser(userId: number) {
  return db.prepare(`
    SELECT st.*, u.full_name, u.username, u.email, c.name AS course_name, c.code AS course_code,
           b.name AS branch_name, b.code AS branch_code, sem.label AS semester_label, ay.year_label
    FROM students st
    JOIN users u ON st.user_id = u.id
    JOIN courses c ON st.course_id = c.id
    JOIN branches b ON st.branch_id = b.id
    JOIN semesters sem ON st.semester_id = sem.id
    JOIN academic_years ay ON st.academic_year_id = ay.id
    WHERE st.user_id = ?
  `).get(userId) as {
    id: number; user_id: number; registration_number: string; course_id: number; branch_id: number;
    semester_id: number; academic_year_id: number; phone: string | null;
    full_name: string; username: string; email: string; course_name: string; course_code: string;
    branch_name: string; branch_code: string; semester_label: string; year_label: string;
  } | undefined;
}

app.get('/api/student/dashboard', requireAuth, requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
  const student = getStudentForUser(req.auth!.userId);
  if (!student) { res.status(404).json({ error: 'Student profile not found.' }); return; }

  const enrolledSubjects = db.prepare(`
    SELECT s.*, c.code AS course_code, b.code AS branch_code, sem.label AS semester_label
    FROM enrollments en
    JOIN subjects s ON en.subject_id = s.id
    JOIN courses c ON s.course_id = c.id
    JOIN branches b ON s.branch_id = b.id
    JOIN semesters sem ON s.semester_id = sem.id
    WHERE en.student_id = ?
    ORDER BY s.code
  `).all(student.id);

  const examinations = db.prepare(`
    SELECT e.*, s.name AS subject_name, s.code AS subject_code,
           (SELECT COUNT(*) FROM questions q WHERE q.examination_id = e.id) AS question_count,
           a.id AS attempt_id, a.status AS attempt_status, a.submitted_at AS attempt_submitted_at
    FROM examinations e
    JOIN subjects s ON e.subject_id = s.id
    JOIN enrollments en ON en.subject_id = s.id AND en.student_id = ? AND en.academic_year_id = e.academic_year_id
    LEFT JOIN exam_attempts a ON a.examination_id = e.id AND a.student_id = ?
    WHERE e.published = 1
    ORDER BY e.start_time DESC
  `).all(student.id, student.id);

  const publishedResults = db.prepare(`
    SELECT r.*, e.title AS exam_title, e.exam_type, s.name AS subject_name, s.code AS subject_code
    FROM results r
    JOIN examinations e ON r.examination_id = e.id
    JOIN subjects s ON e.subject_id = s.id
    WHERE r.student_id = ? AND r.published = 1
    ORDER BY r.published_at DESC, r.calculated_at DESC
  `).all(student.id);

  const announcements = db.prepare(`
    SELECT a.*, u.full_name AS posted_by_name
    FROM announcements a LEFT JOIN users u ON a.posted_by_user_id = u.id
    WHERE a.course_id IS NULL OR a.course_id = ?
    ORDER BY a.posted_at DESC
  `).all(student.course_id);

  res.json({ student, enrolledSubjects, examinations, publishedResults, announcements });
});

app.post('/api/student/exams/:examId/start', requireAuth, requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
  const student = getStudentForUser(req.auth!.userId);
  if (!student) { res.status(404).json({ error: 'Student not found.' }); return; }

  const examId = Number(req.params.examId);
  const exam = db.prepare('SELECT * FROM examinations WHERE id = ?').get(examId) as {
    id: number; subject_id: number; academic_year_id: number; start_time: string; closing_time: string;
    duration_minutes: number; published: number; randomize_questions: number; randomize_options: number;
  } | undefined;

  if (!exam || exam.published !== 1) {
    res.status(404).json({ error: 'Published examination not found.' });
    return;
  }

  const enrolled = db.prepare('SELECT id FROM enrollments WHERE student_id = ? AND subject_id = ? AND academic_year_id = ?')
    .get(student.id, exam.subject_id, exam.academic_year_id);
  if (!enrolled) {
    res.status(403).json({ error: 'You are not enrolled in this subject.' });
    return;
  }

  const nowMs = Date.now();
  const existing = db.prepare('SELECT * FROM exam_attempts WHERE examination_id = ? AND student_id = ?')
    .get(examId, student.id) as { id: number; status: string; deadline_at: string } | undefined;

  if (existing) {
    if (existing.status !== 'IN_PROGRESS') {
      res.status(400).json({ error: 'You have already submitted this examination. Duplicate attempts are not allowed.' });
      return;
    }
    if (nowMs > new Date(existing.deadline_at).getTime()) {
      db.prepare("UPDATE exam_attempts SET status = 'AUTO_SUBMITTED', submitted_at = datetime('now') WHERE id = ?").run(existing.id);
      recalculateResultForAttempt(existing.id);
      res.status(400).json({ error: 'Examination deadline expired and was automatically submitted.' });
      return;
    }
    res.json({ attemptId: existing.id });
    return;
  }

  if (nowMs < new Date(exam.start_time).getTime()) {
    res.status(400).json({ error: `Examination has not started yet (Starts: ${new Date(exam.start_time).toLocaleString()}).` });
    return;
  }
  if (nowMs > new Date(exam.closing_time).getTime()) {
    res.status(400).json({ error: 'Examination closing window has passed.' });
    return;
  }

  let questions = db.prepare('SELECT id FROM questions WHERE examination_id = ? ORDER BY id ASC').all(examId) as Array<{ id: number }>;
  if (questions.length === 0) {
    res.status(400).json({ error: 'No questions configured for this examination.' });
    return;
  }
  if (exam.randomize_questions === 1) {
    questions = shuffleArray(questions);
  }

  const optionOrders: Record<number, number[]> = {};
  for (const q of questions) {
    let opts = db.prepare('SELECT id FROM question_options WHERE question_id = ? ORDER BY option_order').all(q.id) as Array<{ id: number }>;
    if (exam.randomize_options === 1 && opts.length > 2) {
      opts = shuffleArray(opts);
    }
    optionOrders[q.id] = opts.map((o) => o.id);
  }

  const startedAt = new Date(nowMs).toISOString();
  const durDeadline = nowMs + exam.duration_minutes * 60_000;
  const closeMs = new Date(exam.closing_time).getTime();
  const deadlineAt = new Date(Math.min(durDeadline, closeMs)).toISOString();

  const attemptId = Number(db.prepare(`
    INSERT INTO exam_attempts (examination_id, student_id, started_at, deadline_at, status, question_order_json, option_orders_json)
    VALUES (?, ?, ?, ?, 'IN_PROGRESS', ?, ?)
  `).run(examId, student.id, startedAt, deadlineAt, JSON.stringify(questions.map((q) => q.id)), JSON.stringify(optionOrders)).lastInsertRowid);

  res.status(201).json({ attemptId });
});

app.get('/api/student/attempts/:attemptId', requireAuth, requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
  const student = getStudentForUser(req.auth!.userId);
  if (!student) { res.status(404).json({ error: 'Student not found.' }); return; }

  const attemptId = Number(req.params.attemptId);
  const attempt = db.prepare('SELECT * FROM exam_attempts WHERE id = ?').get(attemptId) as {
    id: number; examination_id: number; student_id: number; started_at: string; deadline_at: string; status: string;
    question_order_json: string | null; option_orders_json: string | null;
  } | undefined;

  if (!attempt || attempt.student_id !== student.id) {
    res.status(403).json({ error: 'Unauthorized attempt access.' });
    return;
  }
  if (attempt.status !== 'IN_PROGRESS') {
    res.status(400).json({ error: 'This examination has already been submitted.' });
    return;
  }

  const remainingSeconds = Math.max(0, Math.floor((new Date(attempt.deadline_at).getTime() - Date.now()) / 1000));
  if (remainingSeconds <= 0) {
    db.prepare("UPDATE exam_attempts SET status = 'AUTO_SUBMITTED', submitted_at = datetime('now') WHERE id = ?").run(attemptId);
    recalculateResultForAttempt(attemptId);
    res.status(400).json({ error: 'Time expired. Examination automatically submitted.' });
    return;
  }

  const exam = db.prepare(`
    SELECT e.id, e.title, e.exam_type, e.duration_minutes, e.maximum_marks, e.passing_marks, e.instructions,
           s.name AS subject_name, s.code AS subject_code
    FROM examinations e JOIN subjects s ON e.subject_id = s.id WHERE e.id = ?
  `).get(attempt.examination_id);

  const qOrder: number[] = attempt.question_order_json ? JSON.parse(attempt.question_order_json) : [];
  const optOrderMap: Record<string, number[]> = attempt.option_orders_json ? JSON.parse(attempt.option_orders_json) : {};

  // SECURITY: Never select correct_answer or is_correct for student exam session
  const rawQuestions = db.prepare(`
    SELECT id, question_type, question_text, topic, difficulty_level, marks
    FROM questions WHERE examination_id = ?
  `).all(attempt.examination_id) as Array<{ id: number; question_type: string; question_text: string; topic: string; difficulty_level: string; marks: number }>;

  const qById = new Map(rawQuestions.map((q) => [q.id, q]));
  const orderedQuestions = (qOrder.length > 0 ? qOrder.map((id) => qById.get(id)).filter(Boolean) : rawQuestions) as typeof rawQuestions;

  const questionsWithOptions = orderedQuestions.map((q) => {
    const rawOpts = db.prepare('SELECT id, option_text FROM question_options WHERE question_id = ? ORDER BY option_order').all(q.id) as Array<{ id: number; option_text: string }>;
    const oMap = new Map(rawOpts.map((o) => [o.id, o]));
    const customOrder = optOrderMap[String(q.id)];
    const options = customOrder ? customOrder.map((oid) => oMap.get(oid)).filter(Boolean) : rawOpts;
    return { ...q, options };
  });

  const savedAnswers = db.prepare('SELECT question_id, selected_option_id, answer_text, marked_for_review FROM student_answers WHERE attempt_id = ?').all(attemptId);

  res.json({ attempt: { id: attempt.id, startedAt: attempt.started_at, deadlineAt: attempt.deadline_at }, exam, student, remainingSeconds, questions: questionsWithOptions, savedAnswers });
});

app.post('/api/student/attempts/:attemptId/save', requireAuth, requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
  const student = getStudentForUser(req.auth!.userId);
  if (!student) { res.status(404).json({ error: 'Student not found.' }); return; }

  const attemptId = Number(req.params.attemptId);
  const attempt = db.prepare('SELECT * FROM exam_attempts WHERE id = ?').get(attemptId) as { id: number; student_id: number; status: string; deadline_at: string } | undefined;
  if (!attempt || attempt.student_id !== student.id) { res.status(403).json({ error: 'Unauthorized.' }); return; }
  if (attempt.status !== 'IN_PROGRESS') { res.status(400).json({ error: 'Examination already submitted.' }); return; }

  if (Date.now() > new Date(attempt.deadline_at).getTime()) {
    db.prepare("UPDATE exam_attempts SET status = 'AUTO_SUBMITTED', submitted_at = datetime('now') WHERE id = ?").run(attemptId);
    recalculateResultForAttempt(attemptId);
    res.status(400).json({ error: 'Time expired; examination was automatically submitted.' });
    return;
  }

  const { questionId, selectedOptionId, answerText, markForReview, clearAnswer } = req.body ?? {};
  const qId = Number(questionId);
  if (!qId) { res.status(400).json({ error: 'questionId required.' }); return; }

  const existing = db.prepare('SELECT id FROM student_answers WHERE attempt_id = ? AND question_id = ?').get(attemptId, qId) as { id: number } | undefined;
  const optVal = clearAnswer ? null : (selectedOptionId ? Number(selectedOptionId) : null);
  const txtVal = clearAnswer ? null : (typeof answerText === 'string' ? answerText : null);
  const revVal = markForReview ? 1 : 0;

  if (existing) {
    db.prepare("UPDATE student_answers SET selected_option_id = ?, answer_text = ?, marked_for_review = ?, saved_at = datetime('now') WHERE id = ?")
      .run(optVal, txtVal, revVal, existing.id);
  } else {
    db.prepare('INSERT INTO student_answers (attempt_id, question_id, selected_option_id, answer_text, marked_for_review) VALUES (?, ?, ?, ?, ?)')
      .run(attemptId, qId, optVal, txtVal, revVal);
  }

  res.json({ ok: true });
});

app.post('/api/student/attempts/:attemptId/submit', requireAuth, requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
  const student = getStudentForUser(req.auth!.userId);
  if (!student) { res.status(404).json({ error: 'Student not found.' }); return; }

  const attemptId = Number(req.params.attemptId);
  const attempt = db.prepare('SELECT * FROM exam_attempts WHERE id = ?').get(attemptId) as { id: number; student_id: number; status: string; deadline_at: string } | undefined;
  if (!attempt || attempt.student_id !== student.id) { res.status(403).json({ error: 'Unauthorized.' }); return; }

  if (attempt.status === 'IN_PROGRESS') {
    const autoTimeout = Boolean(req.body?.autoTimeout) || Date.now() > new Date(attempt.deadline_at).getTime();
    db.prepare("UPDATE exam_attempts SET status = ?, submitted_at = datetime('now') WHERE id = ?")
      .run(autoTimeout ? 'AUTO_SUBMITTED' : 'SUBMITTED', attemptId);
    recalculateResultForAttempt(attemptId);
  }
  res.json({ ok: true });
});

app.get('/api/student/results/:resultId/marksheet', requireAuth, requireRole('STUDENT'), (req: AuthedRequest, res: Response) => {
  const student = getStudentForUser(req.auth!.userId);
  if (!student) { res.status(404).json({ error: 'Student not found.' }); return; }

  const result = db.prepare(`
    SELECT r.*, e.title AS exam_title, e.exam_type, e.passing_marks, s.name AS subject_name, s.code AS subject_code
    FROM results r
    JOIN examinations e ON r.examination_id = e.id
    JOIN subjects s ON e.subject_id = s.id
    WHERE r.id = ? AND r.student_id = ? AND r.published = 1
  `).get(Number(req.params.resultId), student.id);

  if (!result) {
    res.status(404).json({ error: 'Published marksheet not found.' });
    return;
  }
  res.json({ student, result });
});

// ==================== VITE / STATIC SERVING ====================
async function startServer() {
  const PORT = 3000;
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ONLINE EXAMINATION SYSTEM running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
