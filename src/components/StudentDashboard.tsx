import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, CalendarClock, FileText, LogOut, Megaphone, PlayCircle, Award } from 'lucide-react';
import { apiFetch } from '../api';
import type { Announcement, AuthUser, ExamResult, Examination, Subject } from '../types';
import { MarksheetModal } from './MarksheetModal';

interface StudentDashboardProps {
  token: string;
  user: AuthUser;
  onStartAttempt: (attemptId: number) => void;
  onLogout: () => void;
}

interface StudentProfile {
  id: number;
  full_name: string;
  registration_number: string;
  course_name: string;
  course_code: string;
  branch_name: string;
  branch_code: string;
  semester_label: string;
  year_label: string;
  email: string;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  token,
  user,
  onStartAttempt,
  onLogout,
}) => {
  const [tab, setTab] = useState<'overview' | 'exams' | 'results' | 'subjects'>('overview');
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Examination[]>([]);
  const [results, setResults] = useState<ExamResult[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedMarksheet, setSelectedMarksheet] = useState<ExamResult | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{
        student: StudentProfile;
        enrolledSubjects: Subject[];
        examinations: Examination[];
        publishedResults: ExamResult[];
        announcements: Announcement[];
      }>('/api/student/dashboard', token);
      setStudent(data.student);
      setSubjects(data.enrolledSubjects);
      setExams(data.examinations);
      setResults(data.publishedResults);
      setAnnouncements(data.announcements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load student dashboard');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleStartExam = async (examId: number) => {
    setError(null);
    try {
      const res = await apiFetch<{ attemptId: number }>(`/api/student/exams/${examId}/start`, token, {
        method: 'POST',
      });
      onStartAttempt(res.attemptId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cannot start examination');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-[#0F2942] text-white border-b border-white/10 no-print">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <span className="font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            ONLINE EXAMINATION SYSTEM
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm text-sky-100/80">
            {(['overview', 'exams', 'results', 'subjects'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`capitalize whitespace-nowrap shrink-0 transition-colors ${
                  tab === key ? 'text-white font-semibold underline underline-offset-8' : 'hover:text-white'
                }`}
              >
                {key === 'overview' ? 'Dashboard' : key}
              </button>
            ))}
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-lg whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-6">
        {/* Student Identity Header */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F2942]">
              {student?.full_name || user.fullName}
            </h1>
            {student && (
              <p className="text-xs text-slate-500 mt-1 font-mono-num">
                {student.registration_number} · {student.course_name} · {student.branch_name} · {student.semester_label} · {student.year_label}
              </p>
            )}
          </div>
          <div className="flex items-center gap-6 text-right">
            <div>
              <div className="text-xs text-slate-500">Enrolled Subjects</div>
              <div className="font-mono-num text-xl font-bold text-[#0F2942]">{subjects.length}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Published Results</div>
              <div className="font-mono-num text-xl font-bold text-[#0284C7]">{results.length}</div>
            </div>
          </div>
        </section>

        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {error}
          </div>
        )}

        {/* Mobile Tab Switcher */}
        <div className="flex md:hidden gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {(['overview', 'exams', 'results', 'subjects'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-md capitalize whitespace-nowrap ${
                tab === key ? 'bg-white text-[#0F2942]' : 'text-slate-600'
              }`}
            >
              {key}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
            Loading academic portal...
          </div>
        ) : (
          <>
            {(tab === 'overview' || tab === 'exams') && (
              <section className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-[#0284C7]" />
                    <h2 className="font-display text-base font-bold text-[#0F2942]">
                      Internal Examinations Schedule
                    </h2>
                  </div>
                  <span className="text-xs text-slate-500 font-mono-num">{exams.length} Assigned</span>
                </div>

                {exams.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">No published examinations scheduled for your enrolled subjects yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                          <th className="py-2.5 pr-4">Examination</th>
                          <th className="py-2.5 pr-4">Subject</th>
                          <th className="py-2.5 pr-4">Window</th>
                          <th className="py-2.5 pr-4 text-right">Duration</th>
                          <th className="py-2.5 pr-4 text-right">Max Marks</th>
                          <th className="py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {exams.map((ex) => {
                          const now = Date.now();
                          const startMs = new Date(ex.start_time).getTime();
                          const closeMs = new Date(ex.closing_time).getTime();
                          const submitted = ex.attempt_status && ex.attempt_status !== 'IN_PROGRESS';
                          const inProgress = ex.attempt_status === 'IN_PROGRESS';
                          const isOpen = now >= startMs && now <= closeMs;

                          return (
                            <tr key={ex.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                              <td className="py-3 pr-4">
                                <div className="font-semibold text-slate-900">{ex.title}</div>
                                <div className="text-xs text-slate-500">{ex.exam_type.replace('_', '-')} · {ex.question_count} Questions</div>
                              </td>
                              <td className="py-3 pr-4 text-slate-700">
                                <span className="font-mono-num text-xs text-slate-500">{ex.subject_code}</span> · {ex.subject_name}
                              </td>
                              <td className="py-3 pr-4 text-xs text-slate-600 font-mono-num">
                                {new Date(ex.start_time).toLocaleDateString()} – {new Date(ex.closing_time).toLocaleDateString()}
                              </td>
                              <td className="py-3 pr-4 text-right font-mono-num">{ex.duration_minutes} min</td>
                              <td className="py-3 pr-4 text-right font-mono-num font-semibold">{ex.maximum_marks}</td>
                              <td className="py-3 text-right">
                                {submitted ? (
                                  <span className="text-xs font-semibold text-emerald-700">
                                    Submitted ({ex.attempt_status})
                                  </span>
                                ) : isOpen ? (
                                  <button
                                    type="button"
                                    onClick={() => void handleStartExam(ex.id)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0F2942] hover:bg-[#163A5C] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                                  >
                                    <PlayCircle className="w-3.5 h-3.5" />
                                    <span>{inProgress ? 'Resume Exam' : 'Start Exam'}</span>
                                  </button>
                                ) : (
                                  <span className="text-xs text-slate-500">
                                    {now < startMs ? 'Upcoming' : 'Window Closed'}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {(tab === 'overview' || tab === 'results') && (
              <div className="grid lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Award className="w-4 h-4 text-[#0284C7]" />
                    <h2 className="font-display text-base font-bold text-[#0F2942]">
                      Published Examination Results
                    </h2>
                  </div>

                  {results.length === 0 ? (
                    <p className="text-sm text-slate-500 py-4">
                      No published results yet. Results become visible once evaluated and published by faculty.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                            <th className="py-2 pr-3">Examination</th>
                            <th className="py-2 pr-3 text-right">Marks</th>
                            <th className="py-2 pr-3 text-right">%</th>
                            <th className="py-2 pr-3">Status</th>
                            <th className="py-2 text-right">Marksheet</th>
                          </tr>
                        </thead>
                        <tbody>
                          {results.map((r) => (
                            <tr key={r.id} className="border-b border-slate-100">
                              <td className="py-3 pr-3">
                                <div className="font-semibold text-slate-900">{r.exam_title}</div>
                                <div className="text-xs text-slate-500">{r.subject_code} · {r.subject_name}</div>
                              </td>
                              <td className="py-3 pr-3 text-right font-mono-num font-semibold">
                                {r.total_marks_obtained} / {r.maximum_marks}
                              </td>
                              <td className="py-3 pr-3 text-right font-mono-num">{r.percentage}%</td>
                              <td className={`py-3 pr-3 text-xs font-bold ${r.passed ? 'text-emerald-700' : 'text-red-700'}`}>
                                {r.passed ? 'PASS' : 'FAIL'}
                              </td>
                              <td className="py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setSelectedMarksheet(r)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span>Marksheet</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Performance Chart (Actual Published Results) */}
                <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-base font-bold text-[#0F2942] mb-4">
                    Performance Overview
                  </h2>
                  {results.length === 0 ? (
                    <p className="text-sm text-slate-500">Performance chart will populate as published results arrive.</p>
                  ) : (
                    <div className="space-y-4">
                      {results.map((r) => (
                        <div key={r.id}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-medium text-slate-700 truncate pr-2">{r.subject_code} · {r.exam_title}</span>
                            <span className="font-mono-num font-bold text-[#0F2942]">{r.percentage}%</span>
                          </div>
                          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#0284C7] rounded-full transition-all"
                              style={{ width: `${Math.min(100, Math.max(0, r.percentage))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {(tab === 'overview' || tab === 'subjects') && (
              <div className="grid lg:grid-cols-12 gap-6">
                <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <BookOpen className="w-4 h-4 text-[#0284C7]" />
                    <h2 className="font-display text-base font-bold text-[#0F2942]">Registered Subjects</h2>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {subjects.map((s) => (
                      <div key={s.id} className="py-3 flex items-center justify-between text-sm">
                        <div>
                          <div className="font-medium text-slate-900">{s.name}</div>
                          <div className="text-xs text-slate-500">{s.semester_label} · {s.credits} Credits</div>
                        </div>
                        <span className="font-mono-num text-xs font-semibold text-[#0F2942]">{s.code}</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Megaphone className="w-4 h-4 text-[#0284C7]" />
                    <h2 className="font-display text-base font-bold text-[#0F2942]">Examination Announcements</h2>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {announcements.map((a) => (
                      <div key={a.id} className="py-3">
                        <div className="text-sm font-semibold text-slate-900">{a.title}</div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{a.message}</p>
                        <div className="text-[11px] text-slate-400 mt-1 font-mono-num">
                          {a.posted_by_name || 'Administration'} · {new Date(a.posted_at).toLocaleDateString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>

      {selectedMarksheet && student && (
        <MarksheetModal
          student={student}
          result={selectedMarksheet}
          onClose={() => setSelectedMarksheet(null)}
        />
      )}
    </div>
  );
};
