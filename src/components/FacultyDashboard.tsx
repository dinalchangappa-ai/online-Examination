import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, ClipboardCheck, LogOut, PlusCircle, Send, Sparkles, Trash2 } from 'lucide-react';
import { apiFetch } from '../api';
import type { AcademicYear, Announcement, AuthUser, Examination, Question, Subject } from '../types';

interface FacultyDashboardProps {
  token: string;
  user: AuthUser;
  onLogout: () => void;
}

interface SubmissionRow {
  attempt_id: number;
  registration_number: string;
  student_name: string;
  status: string;
  submitted_at: string;
  objective_marks: number | null;
  descriptive_marks: number | null;
  total_marks_obtained: number | null;
  maximum_marks: number | null;
  percentage: number | null;
  passed: number | null;
  descriptive_fully_graded: number | null;
  published: number | null;
}

export const FacultyDashboard: React.FC<FacultyDashboardProps> = ({ token, user, onLogout }) => {
  const [tab, setTab] = useState<'exams' | 'students' | 'announcements'>('exams');
  const [faculty, setFaculty] = useState<{ full_name: string; employee_code: string; designation: string; department_name?: string } | null>(null);
  const [subjects, setSubjects] = useState<(Subject & { academic_year_id: number; year_label: string })[]>([]);
  const [exams, setExams] = useState<Examination[]>([]);
  const [students, setStudents] = useState<Array<{ id: number; registration_number: string; full_name: string; email: string; course_code: string; branch_code: string; semester_label: string }>>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Selected Exam for Question Management or Submissions
  const [activeExamId, setActiveExamId] = useState<number | null>(null);
  const [panelMode, setPanelMode] = useState<'questions' | 'submissions' | null>(null);
  const [examQuestions, setExamQuestions] = useState<Question[]>([]);
  const [bankCount, setBankCount] = useState(0);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);

  // Evaluate Attempt Modal/Drawer
  const [evalAttemptId, setEvalAttemptId] = useState<number | null>(null);
  const [evalData, setEvalData] = useState<{
    attempt: { id: number; student_name: string; registration_number: string; exam_title: string; maximum_marks: number };
    answers: Array<{
      question: { id: number; question_type: string; question_text: string; topic: string; marks: number; reference_explanation: string | null };
      answer: { id: number; selected_option_text?: string; answer_text?: string; marks_awarded: number | null; faculty_remarks?: string; evaluated: number } | null;
    }>;
  } | null>(null);
  const [gradeInputs, setGradeInputs] = useState<Record<number, { marks: string; remarks: string }>>({});

  // Create Exam Form
  const nowIsoLocal = new Date(Date.now() + 60_000).toISOString().slice(0, 16);
  const nextWeekIsoLocal = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16);
  const [examForm, setExamForm] = useState({
    title: '',
    examType: 'IA_1',
    subjectId: '',
    academicYearId: '',
    startTime: nowIsoLocal,
    closingTime: nextWeekIsoLocal,
    durationMinutes: '60',
    maximumMarks: '50',
    passingMarks: '20',
    instructions: '',
  });

  // Add Question Form
  const [qForm, setQForm] = useState({
    questionType: 'MCQ',
    questionText: '',
    topic: '',
    difficultyLevel: 'MEDIUM',
    marks: '5',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
    correctOption: 'A',
    referenceExplanation: '',
  });

  // Announcement Form
  const [annForm, setAnnForm] = useState({ title: '', message: '' });

  const loadDashboard = useCallback(async () => {
    try {
      const data = await apiFetch<{
        faculty: { full_name: string; employee_code: string; designation: string; department_name?: string };
        assignedSubjects: (Subject & { academic_year_id: number; year_label: string })[];
        examinations: Examination[];
        students: Array<{ id: number; registration_number: string; full_name: string; email: string; course_code: string; branch_code: string; semester_label: string }>;
        academicYears: AcademicYear[];
        announcements: Announcement[];
      }>('/api/faculty/dashboard', token);
      setFaculty(data.faculty);
      setSubjects(data.assignedSubjects);
      setExams(data.examinations);
      setStudents(data.students);
      setYears(data.academicYears);
      setAnnouncements(data.announcements);
      setExamForm((prev) => ({
        ...prev,
        subjectId: prev.subjectId || (data.assignedSubjects[0] ? String(data.assignedSubjects[0].id) : ''),
        academicYearId: prev.academicYearId || (data.academicYears[0] ? String(data.academicYears[0].id) : ''),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load faculty dashboard');
    }
  }, [token]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const loadExamQuestions = async (examId: number) => {
    setActiveExamId(examId);
    setPanelMode('questions');
    setEvalAttemptId(null);
    const res = await apiFetch<{ questions: Question[]; bankQuestions: Question[] }>(`/api/faculty/examinations/${examId}`, token);
    setExamQuestions(res.questions);
    setBankCount(res.bankQuestions.length);
  };

  const loadSubmissions = async (examId: number) => {
    setActiveExamId(examId);
    setPanelMode('submissions');
    setEvalAttemptId(null);
    const res = await apiFetch<{ submissions: SubmissionRow[] }>(`/api/faculty/examinations/${examId}/submissions`, token);
    setSubmissions(res.submissions);
  };

  const loadAttemptEvaluation = async (attemptId: number) => {
    setEvalAttemptId(attemptId);
    const res = await apiFetch<NonNullable<typeof evalData>>(`/api/faculty/attempts/${attemptId}`, token);
    setEvalData(res);
    const inputs: Record<number, { marks: string; remarks: string }> = {};
    for (const item of res.answers) {
      if (item.answer) {
        inputs[item.answer.id] = {
          marks: item.answer.marks_awarded !== null ? String(item.answer.marks_awarded) : '',
          remarks: item.answer.faculty_remarks || '',
        };
      }
    }
    setGradeInputs(inputs);
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const maxM = Number(examForm.maximumMarks);
    if (maxM < 50) {
      setError('An examination must contain a minimum of 50 total marks.');
      return;
    }
    try {
      const res = await apiFetch<{ id: number }>('/api/faculty/examinations', token, {
        method: 'POST',
        body: JSON.stringify({
          ...examForm,
          subjectId: Number(examForm.subjectId),
          academicYearId: Number(examForm.academicYearId),
          durationMinutes: Number(examForm.durationMinutes),
          maximumMarks: maxM,
          passingMarks: Number(examForm.passingMarks),
        }),
      });
      setNotice('Examination scheduled. Add questions matching the maximum marks before publishing.');
      setExamForm((prev) => ({ ...prev, title: '', instructions: '' }));
      await loadDashboard();
      await loadExamQuestions(res.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create examination');
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeExamId) return;
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/faculty/examinations/${activeExamId}/questions`, token, {
        method: 'POST',
        body: JSON.stringify({ ...qForm, marks: Number(qForm.marks) }),
      });
      setQForm((prev) => ({ ...prev, questionText: '', optionA: '', optionB: '', optionC: '', optionD: '', referenceExplanation: '' }));
      setNotice('Question added.');
      await loadDashboard();
      await loadExamQuestions(activeExamId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add question');
    }
  };

  const handleAutoPopulate = async () => {
    if (!activeExamId) return;
    setError(null);
    try {
      const res = await apiFetch<{ added: number; totalMarks: number }>(`/api/faculty/examinations/${activeExamId}/auto-populate`, token, {
        method: 'POST',
      });
      setNotice(`Added ${res.added} random questions from Question Bank (Paper Total: ${res.totalMarks}).`);
      await loadDashboard();
      await loadExamQuestions(activeExamId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-populate failed');
    }
  };

  const handlePublishExam = async (examId: number) => {
    setError(null);
    setNotice(null);
    try {
      await apiFetch(`/api/faculty/examinations/${examId}/publish`, token, { method: 'POST' });
      setNotice('Examination published to enrolled students.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cannot publish examination');
    }
  };

  const handleGradeDescriptive = async (answerId: number) => {
    const inp = gradeInputs[answerId];
    if (!inp) return;
    setError(null);
    try {
      await apiFetch(`/api/faculty/answers/${answerId}/grade`, token, {
        method: 'POST',
        body: JSON.stringify({ marksAwarded: Number(inp.marks), remarks: inp.remarks }),
      });
      setNotice('Descriptive grade saved and result recalculated.');
      if (evalAttemptId) await loadAttemptEvaluation(evalAttemptId);
      if (activeExamId) await loadSubmissions(activeExamId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save grade');
    }
  };

  const handlePublishResults = async (examId: number) => {
    setError(null);
    await apiFetch(`/api/faculty/examinations/${examId}/publish-results`, token, { method: 'POST' });
    setNotice('Results published! Students can now view marks and marksheets.');
    await loadSubmissions(examId);
    await loadDashboard();
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    await apiFetch('/api/faculty/announcements', token, {
      method: 'POST',
      body: JSON.stringify(annForm),
    });
    setAnnForm({ title: '', message: '' });
    setNotice('Announcement published.');
    await loadDashboard();
  };

  const activeExam = exams.find((e) => e.id === activeExamId) || null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-[#0F2942] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <span className="font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            ONLINE EXAMINATION SYSTEM
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm text-sky-100/80">
            <button type="button" onClick={() => setTab('exams')} className={`whitespace-nowrap ${tab === 'exams' ? 'text-white font-semibold underline underline-offset-8' : 'hover:text-white'}`}>
              Examinations & Grading
            </button>
            <button type="button" onClick={() => setTab('students')} className={`whitespace-nowrap ${tab === 'students' ? 'text-white font-semibold underline underline-offset-8' : 'hover:text-white'}`}>
              Enrolled Students
            </button>
            <button type="button" onClick={() => setTab('announcements')} className={`whitespace-nowrap ${tab === 'announcements' ? 'text-white font-semibold underline underline-offset-8' : 'hover:text-white'}`}>
              Announcements
            </button>
          </nav>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-lg whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F2942]">
              {faculty?.full_name || user.fullName}
            </h1>
            <p className="text-xs text-slate-500 mt-1 font-mono-num">
              {faculty?.employee_code} · {faculty?.designation} · {faculty?.department_name || 'Faculty'}
            </p>
          </div>
          <div className="flex gap-6 text-right">
            <div>
              <div className="text-xs text-slate-500">Assigned Subjects</div>
              <div className="font-mono-num text-xl font-bold text-[#0F2942]">{subjects.length}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Examinations</div>
              <div className="font-mono-num text-xl font-bold text-[#0284C7]">{exams.length}</div>
            </div>
          </div>
        </section>

        {notice && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
            {notice}
          </div>
        )}
        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        {tab === 'exams' && (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Schedule New Exam */}
            <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 h-fit">
              <div className="flex items-center gap-2 mb-4">
                <PlusCircle className="w-4 h-4 text-[#0284C7]" />
                <h2 className="font-display text-base font-bold text-[#0F2942]">Schedule Internal Exam</h2>
              </div>
              <form onSubmit={handleCreateExam} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Examination Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Internal Assessment 2 - DBMS"
                    value={examForm.title}
                    onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Type</label>
                    <select
                      value={examForm.examType}
                      onChange={(e) => setExamForm({ ...examForm, examType: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="IA_1">Internal Assessment 1 (IA-1)</option>
                      <option value="IA_2">Internal Assessment 2 (IA-2)</option>
                      <option value="IA_3">Internal Assessment 3 (IA-3)</option>
                      <option value="UNIT_TEST">Unit Test</option>
                      <option value="MODEL_EXAM">Model Examination</option>
                      <option value="PRACTICE_EXAM">Practice Examination</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                    <select
                      required
                      value={examForm.subjectId}
                      onChange={(e) => setExamForm({ ...examForm, subjectId: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time</label>
                    <input
                      type="datetime-local"
                      required
                      value={examForm.startTime}
                      onChange={(e) => setExamForm({ ...examForm, startTime: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Closing Time</label>
                    <input
                      type="datetime-local"
                      required
                      value={examForm.closingTime}
                      onChange={(e) => setExamForm({ ...examForm, closingTime: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Duration (m)</label>
                    <input
                      type="number"
                      min={10}
                      required
                      value={examForm.durationMinutes}
                      onChange={(e) => setExamForm({ ...examForm, durationMinutes: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Max Marks (≥50)</label>
                    <input
                      type="number"
                      required
                      value={examForm.maximumMarks}
                      onChange={(e) => setExamForm({ ...examForm, maximumMarks: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Pass Marks</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={examForm.passingMarks}
                      onChange={(e) => setExamForm({ ...examForm, passingMarks: e.target.value })}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg font-mono-num"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year</label>
                  <select
                    value={examForm.academicYearId}
                    onChange={(e) => setExamForm({ ...examForm, academicYearId: e.target.value })}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {years.map((y) => <option key={y.id} value={y.id}>{y.year_label}</option>)}
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#0F2942] hover:bg-[#163A5C] text-white text-xs font-semibold rounded-lg"
                >
                  Create Examination
                </button>
              </form>
            </section>

            {/* Right: Exams Table + Active Question/Grading Panel */}
            <div className="lg:col-span-8 space-y-6">
              <section className="bg-white border border-slate-200 rounded-xl p-6">
                <h2 className="font-display text-base font-bold text-[#0F2942] mb-4">Your Examinations</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                        <th className="py-2 pr-3">Examination</th>
                        <th className="py-2 pr-3">Subject</th>
                        <th className="py-2 pr-3 text-right">Paper Marks</th>
                        <th className="py-2 pr-3">State</th>
                        <th className="py-2 text-right">Manage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {exams.map((ex) => (
                        <tr key={ex.id} className="border-b border-slate-100">
                          <td className="py-3 pr-3">
                            <div className="font-semibold text-slate-900">{ex.title}</div>
                            <div className="text-xs text-slate-500">{ex.exam_type} · {ex.duration_minutes} min</div>
                          </td>
                          <td className="py-3 pr-3 text-xs text-slate-600 font-mono-num">{ex.subject_code}</td>
                          <td className="py-3 pr-3 text-right font-mono-num">
                            {ex.total_question_marks} / {ex.maximum_marks}
                          </td>
                          <td className="py-3 pr-3 text-xs font-semibold">
                            {ex.published ? (
                              <span className="text-emerald-700">{ex.results_published ? 'Results Published' : 'Published'}</span>
                            ) : (
                              <span className="text-amber-700">Draft</span>
                            )}
                          </td>
                          <td className="py-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void loadExamQuestions(ex.id)}
                              className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50"
                            >
                              Questions ({ex.question_count})
                            </button>
                            <button
                              type="button"
                              onClick={() => void loadSubmissions(ex.id)}
                              className="px-2.5 py-1 text-xs font-semibold bg-sky-50 text-[#0F2942] border border-sky-200 rounded-md hover:bg-sky-100"
                            >
                              Submissions ({ex.submission_count})
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Question Paper Builder Panel */}
              {activeExam && panelMode === 'questions' && (
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0F2942]">
                        Question Paper: {activeExam.title}
                      </h3>
                      <p className="text-xs text-slate-500 font-mono-num">
                        Assigned Marks: {activeExam.total_question_marks} / {activeExam.maximum_marks} (Min 50 required to publish)
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {bankCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleAutoPopulate()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-sky-300 bg-sky-50 text-[#0F2942] rounded-lg"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Randomize from Bank ({bankCount})</span>
                        </button>
                      )}
                      {!activeExam.published && (
                        <button
                          type="button"
                          onClick={() => void handlePublishExam(activeExam.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Publish Examination</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Add Question Form */}
                  <form onSubmit={handleAddQuestion} className="grid sm:grid-cols-12 gap-3 p-4 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="sm:col-span-4">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Question Type</label>
                      <select
                        value={qForm.questionType}
                        onChange={(e) => setQForm({ ...qForm, questionType: e.target.value, correctOption: e.target.value === 'TRUE_FALSE' ? 'TRUE' : 'A' })}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="MCQ">Multiple Choice (MCQ)</option>
                        <option value="TRUE_FALSE">True / False</option>
                        <option value="SHORT_ANSWER">Short Answer</option>
                        <option value="LONG_ANSWER">Long Answer</option>
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Topic</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Normalization"
                        value={qForm.topic}
                        onChange={(e) => setQForm({ ...qForm, topic: e.target.value })}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Marks</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={qForm.marks}
                        onChange={(e) => setQForm({ ...qForm, marks: e.target.value })}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white font-mono-num"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Difficulty</label>
                      <select
                        value={qForm.difficultyLevel}
                        onChange={(e) => setQForm({ ...qForm, difficultyLevel: e.target.value })}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="EASY">EASY</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HARD">HARD</option>
                      </select>
                    </div>
                    <div className="sm:col-span-12">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Question Description</label>
                      <textarea
                        rows={2}
                        required
                        value={qForm.questionText}
                        onChange={(e) => setQForm({ ...qForm, questionText: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      />
                    </div>

                    {qForm.questionType === 'MCQ' && (
                      <>
                        <div className="sm:col-span-3"><input type="text" placeholder="Option A" required value={qForm.optionA} onChange={(e) => setQForm({ ...qForm, optionA: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" /></div>
                        <div className="sm:col-span-3"><input type="text" placeholder="Option B" required value={qForm.optionB} onChange={(e) => setQForm({ ...qForm, optionB: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" /></div>
                        <div className="sm:col-span-3"><input type="text" placeholder="Option C" required value={qForm.optionC} onChange={(e) => setQForm({ ...qForm, optionC: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" /></div>
                        <div className="sm:col-span-3"><input type="text" placeholder="Option D" required value={qForm.optionD} onChange={(e) => setQForm({ ...qForm, optionD: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white" /></div>
                        <div className="sm:col-span-4">
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Correct Option</label>
                          <select value={qForm.correctOption} onChange={(e) => setQForm({ ...qForm, correctOption: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                            <option value="A">Option A</option><option value="B">Option B</option><option value="C">Option C</option><option value="D">Option D</option>
                          </select>
                        </div>
                      </>
                    )}

                    {qForm.questionType === 'TRUE_FALSE' && (
                      <div className="sm:col-span-4">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Correct Answer</label>
                        <select value={qForm.correctOption} onChange={(e) => setQForm({ ...qForm, correctOption: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                          <option value="TRUE">True</option><option value="FALSE">False</option>
                        </select>
                      </div>
                    )}

                    <div className="sm:col-span-8 flex items-end justify-end">
                      <button type="submit" className="px-4 py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-lg hover:bg-[#163A5C]">
                        Add Question to Paper
                      </button>
                    </div>
                  </form>

                  {/* Questions List */}
                  <div className="divide-y divide-slate-100">
                    {examQuestions.map((q, idx) => (
                      <div key={q.id} className="py-3 flex items-start justify-between gap-4">
                        <div>
                          <div className="text-xs text-slate-500 font-mono-num">
                            Q{idx + 1} · {q.question_type} · {q.topic} · {q.difficulty_level} · {q.marks} Marks
                          </div>
                          <div className="text-sm font-medium text-slate-900 mt-0.5">{q.question_text}</div>
                        </div>
                        {!activeExam.published && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/faculty/questions/${q.id}`, token, { method: 'DELETE' });
                              await loadDashboard();
                              await loadExamQuestions(activeExam.id);
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-600"
                            aria-label="Delete question"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Submissions & Grading Panel */}
              {activeExam && panelMode === 'submissions' && (
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#0F2942]">
                        Submissions & Evaluation: {activeExam.title}
                      </h3>
                      <p className="text-xs text-slate-500">Evaluate descriptive responses and publish final results.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handlePublishResults(activeExam.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C]"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Publish Results</span>
                    </button>
                  </div>

                  {submissions.length === 0 ? (
                    <p className="text-sm text-slate-500">No student submissions recorded yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                            <th className="py-2 pr-3">Reg No</th>
                            <th className="py-2 pr-3">Student</th>
                            <th className="py-2 pr-3">Status</th>
                            <th className="py-2 pr-3 text-right">Score</th>
                            <th className="py-2 text-right">Evaluate</th>
                          </tr>
                        </thead>
                        <tbody>
                          {submissions.map((sub) => (
                            <tr key={sub.attempt_id} className="border-b border-slate-100">
                              <td className="py-2.5 pr-3 font-mono-num text-xs">{sub.registration_number}</td>
                              <td className="py-2.5 pr-3 font-medium">{sub.student_name}</td>
                              <td className="py-2.5 pr-3 text-xs">{sub.status} {sub.published ? '· Published' : ''}</td>
                              <td className="py-2.5 pr-3 text-right font-mono-num">
                                {sub.total_marks_obtained ?? 0} / {sub.maximum_marks ?? activeExam.maximum_marks}
                              </td>
                              <td className="py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => void loadAttemptEvaluation(sub.attempt_id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50"
                                >
                                  <ClipboardCheck className="w-3.5 h-3.5" />
                                  <span>Evaluate</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {evalData && (
                    <div className="pt-4 border-t border-slate-200 space-y-4">
                      <h4 className="font-display text-sm font-bold text-[#0F2942]">
                        Grading Sheet: {evalData.attempt.student_name} ({evalData.attempt.registration_number})
                      </h4>
                      {evalData.answers.map((item, i) => (
                        <div key={item.question.id} className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2">
                          <div className="flex justify-between text-xs font-semibold text-slate-600">
                            <span>Q{i + 1} · {item.question.question_type} · {item.question.topic}</span>
                            <span className="font-mono-num">Max: {item.question.marks}</span>
                          </div>
                          <p className="text-sm font-medium text-slate-900">{item.question.question_text}</p>

                          {item.question.question_type === 'MCQ' || item.question.question_type === 'TRUE_FALSE' ? (
                            <div className="text-xs text-slate-700">
                              Selected: <strong>{item.answer?.selected_option_text || 'Unanswered'}</strong> · Auto-Awarded:{' '}
                              <strong className="font-mono-num">{item.answer?.marks_awarded ?? 0}</strong>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="p-3 bg-white border border-slate-200 rounded text-xs text-slate-800 whitespace-pre-wrap">
                                {item.answer?.answer_text || 'No descriptive response submitted.'}
                              </div>
                              {item.answer && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="number"
                                    step="0.5"
                                    min={0}
                                    max={item.question.marks}
                                    placeholder={`0 - ${item.question.marks}`}
                                    value={gradeInputs[item.answer.id]?.marks ?? ''}
                                    onChange={(e) =>
                                      setGradeInputs((prev) => ({
                                        ...prev,
                                        [item.answer!.id]: {
                                          marks: e.target.value,
                                          remarks: prev[item.answer!.id]?.remarks || '',
                                        },
                                      }))
                                    }
                                    className="w-28 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-mono-num"
                                  />
                                  <input
                                    type="text"
                                    placeholder="Faculty remarks"
                                    value={gradeInputs[item.answer.id]?.remarks ?? ''}
                                    onChange={(e) =>
                                      setGradeInputs((prev) => ({
                                        ...prev,
                                        [item.answer!.id]: {
                                          marks: prev[item.answer!.id]?.marks || '0',
                                          remarks: e.target.value,
                                        },
                                      }))
                                    }
                                    className="flex-1 min-w-[180px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => void handleGradeDescriptive(item.answer!.id)}
                                    className="px-3.5 py-1.5 bg-[#0F2942] text-white text-xs font-semibold rounded-lg"
                                  >
                                    Save Grade
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>
        )}

        {tab === 'students' && (
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <BookOpen className="w-4 h-4 text-[#0284C7]" />
              <h2 className="font-display text-base font-bold text-[#0F2942]">Students Enrolled in Your Subjects</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                    <th className="py-2 pr-4">Reg No</th>
                    <th className="py-2 pr-4">Full Name</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Course & Branch</th>
                    <th className="py-2">Semester</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-4 font-mono-num text-xs font-semibold">{s.registration_number}</td>
                      <td className="py-2.5 pr-4 font-medium">{s.full_name}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">{s.email}</td>
                      <td className="py-2.5 pr-4 text-xs">{s.course_code} · {s.branch_code}</td>
                      <td className="py-2.5 text-xs">{s.semester_label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'announcements' && (
          <div className="grid lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 h-fit">
              <h2 className="font-display text-base font-bold text-[#0F2942] mb-4">Post Faculty Announcement</h2>
              <form onSubmit={handlePostAnnouncement} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Announcement Title"
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <textarea
                  rows={4}
                  required
                  placeholder="Examination instructions or syllabus updates..."
                  value={annForm.message}
                  onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <button type="submit" className="w-full py-2.5 bg-[#0F2942] text-white text-xs font-semibold rounded-lg">
                  Publish Announcement
                </button>
              </form>
            </section>
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-base font-bold text-[#0F2942] mb-4">Recent Announcements</h2>
              <div className="divide-y divide-slate-100">
                {announcements.map((a) => (
                  <div key={a.id} className="py-3">
                    <div className="text-sm font-semibold text-slate-900">{a.title}</div>
                    <p className="text-xs text-slate-600 mt-1">{a.message}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};
