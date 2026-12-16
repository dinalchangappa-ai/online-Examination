export type UserRole = 'ADMIN' | 'FACULTY' | 'STUDENT';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export interface Course {
  id: number;
  name: string;
  code: string;
  program_category: string;
  duration_semesters: number;
}

export interface Department {
  id: number;
  name: string;
  code: string;
}

export interface Branch {
  id: number;
  name: string;
  code: string;
  course_id: number;
  course_name?: string;
  course_code?: string;
  department_id?: number;
  department_name?: string;
}

export interface Semester {
  id: number;
  semester_number: number;
  label: string;
}

export interface AcademicYear {
  id: number;
  year_label: string;
  current_year: number;
}

export interface Subject {
  id: number;
  name: string;
  code: string;
  credits: number;
  course_id: number;
  branch_id: number;
  semester_id: number;
  course_code?: string;
  branch_code?: string;
  semester_label?: string;
}

export interface Examination {
  id: number;
  title: string;
  exam_type: string;
  subject_id: number;
  subject_name?: string;
  subject_code?: string;
  course_code?: string;
  semester_label?: string;
  academic_year_id: number;
  start_time: string;
  closing_time: string;
  duration_minutes: number;
  maximum_marks: number;
  passing_marks: number;
  target_question_count: number;
  randomize_questions: number;
  randomize_options: number;
  published: number;
  results_published: number;
  instructions?: string;
  total_question_marks?: number;
  question_count?: number;
  submission_count?: number;
  attempt_id?: number | null;
  attempt_status?: string | null;
}

export interface QuestionOption {
  id: number;
  option_text: string;
  option_order?: number;
  is_correct?: number;
}

export interface Question {
  id: number;
  question_type: 'MCQ' | 'TRUE_FALSE' | 'SHORT_ANSWER' | 'LONG_ANSWER';
  question_text: string;
  topic: string;
  difficulty_level: string;
  marks: number;
  options: QuestionOption[];
  correct_answer?: string | null;
  reference_explanation?: string | null;
}

export interface ExamResult {
  id: number;
  attempt_id: number;
  examination_id: number;
  student_id: number;
  registration_number?: string;
  student_name?: string;
  course_code?: string;
  semester_label?: string;
  exam_title?: string;
  exam_type?: string;
  subject_name?: string;
  subject_code?: string;
  objective_marks: number;
  descriptive_marks: number;
  total_marks_obtained: number;
  maximum_marks: number;
  passing_marks?: number;
  percentage: number;
  passed: number;
  descriptive_fully_graded: number;
  published: number;
  published_at?: string;
}

export interface Announcement {
  id: number;
  title: string;
  message: string;
  course_id?: number | null;
  course_name?: string | null;
  posted_by_name?: string | null;
  posted_at: string;
}
