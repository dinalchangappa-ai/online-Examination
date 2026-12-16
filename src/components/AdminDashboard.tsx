import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Download, LogOut, Search, Trash2, Users } from 'lucide-react';
import { apiFetch } from '../api';
import type {
  AcademicYear,
  Announcement,
  AuthUser,
  Branch,
  Course,
  Department,
  ExamResult,
  Examination,
  Semester,
  Subject,
} from '../types';

interface AdminDashboardProps {
  token: string;
  user: AuthUser;
  onLogout: () => void;
}

interface AdminOverviewData {
  stats: { students: number; faculty: number; courses: number; subjects: number; examinations: number };
  courses: Course[];
  departments: Department[];
  branches: Branch[];
  semesters: Semester[];
  academicYears: AcademicYear[];
  subjects: Subject[];
  faculties: Array<{ id: number; full_name: string; employee_code: string; designation: string; department_name?: string }>;
  facultyAssignments: Array<{ id: number; faculty_name: string; employee_code: string; subject_code: string; subject_name: string; year_label: string }>;
  students: Array<{ id: number; registration_number: string; full_name: string; email: string; course_code: string; branch_code: string; semester_label: string }>;
  examinations: Examination[];
  results: ExamResult[];
  coursePerformance: Array<{ course_code: string; course_name: string; attempts: number; avg_percentage: number | null; pass_count: number | null }>;
  announcements: Announcement[];
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ token, user, onLogout }) => {
  const [tab, setTab] = useState<'overview' | 'academics' | 'users' | 'exams'>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [filterCourse, setFilterCourse] = useState('');
  const [filterSemester, setFilterSemester] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [courseForm, setCourseForm] = useState({ name: '', code: '', programCategory: 'Engineering', durationSemesters: '8' });
  const [branchForm, setBranchForm] = useState({ name: '', code: '', courseId: '', departmentId: '' });
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '', credits: '4', courseId: '', branchId: '', semesterId: '' });
  const [assignForm, setAssignForm] = useState({ facultyId: '', subjectId: '', academicYearId: '' });
  const [studentForm, setStudentForm] = useState({
    fullName: '', username: '', email: '', password: '', registrationNumber: '', courseId: '', branchId: '', semesterId: '', academicYearId: '',
  });
  const [facultyForm, setFacultyForm] = useState({
    fullName: '', username: '', email: '', password: '', employeeCode: '', designation: 'Assistant Professor', departmentId: '',
  });
  const [annForm, setAnnForm] = useState({ title: '', message: '', courseId: '' });

  const loadOverview = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterCourse) params.set('courseId', filterCourse);
      if (filterSemester) params.set('semesterId', filterSemester);
      if (searchQuery.trim()) params.set('query', searchQuery.trim());
      const res = await apiFetch<AdminOverviewData>(`/api/admin/overview?${params.toString()}`, token);
      setData(res);
      setBranchForm((p) => ({
        ...p,
        courseId: p.courseId || (res.courses[0] ? String(res.courses[0].id) : ''),
        departmentId: p.departmentId || (res.departments[0] ? String(res.departments[0].id) : ''),
      }));
      setSubjectForm((p) => ({
        ...p,
        courseId: p.courseId || (res.courses[0] ? String(res.courses[0].id) : ''),
        branchId: p.branchId || (res.branches[0] ? String(res.branches[0].id) : ''),
        semesterId: p.semesterId || (res.semesters[0] ? String(res.semesters[0].id) : ''),
      }));
      setAssignForm((p) => ({
        ...p,
        facultyId: p.facultyId || (res.faculties[0] ? String(res.faculties[0].id) : ''),
        subjectId: p.subjectId || (res.subjects[0] ? String(res.subjects[0].id) : ''),
        academicYearId: p.academicYearId || (res.academicYears[0] ? String(res.academicYears[0].id) : ''),
      }));
      setStudentForm((p) => ({
        ...p,
        courseId: p.courseId || (res.courses[0] ? String(res.courses[0].id) : ''),
        branchId: p.branchId || (res.branches[0] ? String(res.branches[0].id) : ''),
        semesterId: p.semesterId || (res.semesters[0] ? String(res.semesters[0].id) : ''),
        academicYearId: p.academicYearId || (res.academicYears[0] ? String(res.academicYears[0].id) : ''),
      }));
      setFacultyForm((p) => ({
        ...p,
        departmentId: p.departmentId || (res.departments[0] ? String(res.departments[0].id) : ''),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console');
    }
  }, [filterCourse, filterSemester, searchQuery, token]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(successText);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    }
  };

  const downloadCsvReport = async () => {
    try {
      const csvText = await apiFetch<string>('/api/admin/reports/csv', token);
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'examination-report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV download failed');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="bg-[#0F2942] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <span className="font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0">
            ONLINE EXAMINATION SYSTEM
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm text-sky-100/80">
            {([
              ['overview', 'Overview'],
              ['academics', 'Courses & Subjects'],
              ['users', 'Students & Faculty'],
              ['exams', 'Exams & Reports'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`whitespace-nowrap shrink-0 ${tab === key ? 'text-white font-semibold underline underline-offset-8' : 'hover:text-white'}`}
              >
                {label}
              </button>
            ))}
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F2942]">Administration Control Center</h1>
            <p className="text-xs text-slate-500 mt-0.5">Signed in as {user.fullName} · Multi-Course Examination Governance</p>
          </div>
          <button
            type="button"
            onClick={() => void downloadCsvReport()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F2942] hover:bg-[#163A5C] text-white text-xs font-semibold rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV Report</span>
          </button>
        </div>

        {/* Mobile Nav */}
        <div className="flex md:hidden gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          {(['overview', 'academics', 'users', 'exams'] as const).map((k) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`flex-1 py-1.5 px-3 text-xs font-semibold rounded-md capitalize ${tab === k ? 'bg-white text-[#0F2942]' : 'text-slate-600'}`}>{k}</button>
          ))}
        </div>

        {notice && <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">{notice}</div>}
        {error && <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">{error}</div>}

        {data && (
          <>
            {/* KPI Strip */}
            <section className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {[
                ['Students', data.stats.students],
                ['Faculty', data.stats.faculty],
                ['Courses', data.stats.courses],
                ['Subjects', data.stats.subjects],
                ['Examinations', data.stats.examinations],
              ].map(([label, val]) => (
                <div key={String(label)} className="bg-white border border-slate-200 rounded-xl p-4">
                  <div className="text-xs text-slate-500">{label}</div>
                  <div className="font-mono-num text-2xl font-bold text-[#0F2942] mt-1">{val}</div>
                </div>
              ))}
            </section>

            {tab === 'overview' && (
              <div className="grid lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <BarChart3 className="w-4 h-4 text-[#0284C7]" />
                    <h2 className="font-display text-base font-bold text-[#0F2942]">Course-Wise Performance Summary</h2>
                  </div>
                  <div className="space-y-4">
                    {data.coursePerformance.map((cp) => (
                      <div key={cp.course_code}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-800">{cp.course_code} · {cp.course_name}</span>
                          <span className="font-mono-num text-slate-600">
                            {cp.attempts > 0 ? `${cp.avg_percentage}% avg (${cp.attempts} attempts)` : 'No attempts yet'}
                          </span>
                        </div>
                        <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-[#0284C7] rounded-full" style={{ width: `${cp.avg_percentage ?? 0}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="font-display text-base font-bold text-[#0F2942]">Publish Institution Announcement</h2>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void runAction(async () => {
                        await apiFetch('/api/admin/announcements', token, {
                          method: 'POST',
                          body: JSON.stringify({ ...annForm, courseId: annForm.courseId ? Number(annForm.courseId) : null }),
                        });
                        setAnnForm({ title: '', message: '', courseId: '' });
                      }, 'Announcement published.');
                    }}
                    className="space-y-3"
                  >
                    <input type="text" required placeholder="Title" value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                    <select value={annForm.courseId} onChange={(e) => setAnnForm({ ...annForm, courseId: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                      <option value="">All Courses</option>
                      {data.courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    <textarea rows={3} required placeholder="Announcement details..." value={annForm.message} onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })} className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                    <button type="submit" className="w-full py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-lg">Publish Announcement</button>
                  </form>
                </section>
              </div>
            )}

            {tab === 'academics' && (
              <div className="grid lg:grid-cols-12 gap-6">
                <section className="lg:col-span-5 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display text-sm font-bold text-[#0F2942] mb-3">Add Academic Course</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runAction(async () => {
                          await apiFetch('/api/admin/courses', token, {
                            method: 'POST',
                            body: JSON.stringify({ ...courseForm, durationSemesters: Number(courseForm.durationSemesters) }),
                          });
                          setCourseForm({ name: '', code: '', programCategory: 'Engineering', durationSemesters: '8' });
                        }, 'Course added.');
                      }}
                      className="grid grid-cols-2 gap-2.5"
                    >
                      <input type="text" required placeholder="Course Name" value={courseForm.name} onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })} className="col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="text" required placeholder="Code (e.g. BBA)" value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="text" required placeholder="Category" value={courseForm.programCategory} onChange={(e) => setCourseForm({ ...courseForm, programCategory: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="number" min={1} required value={courseForm.durationSemesters} onChange={(e) => setCourseForm({ ...courseForm, durationSemesters: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono-num" />
                      <button type="submit" className="px-3 py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-lg">Add Course</button>
                    </form>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display text-sm font-bold text-[#0F2942] mb-3">Add Branch</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runAction(async () => {
                          await apiFetch('/api/admin/branches', token, {
                            method: 'POST',
                            body: JSON.stringify({
                              name: branchForm.name,
                              code: branchForm.code,
                              courseId: Number(branchForm.courseId),
                              departmentId: branchForm.departmentId ? Number(branchForm.departmentId) : null,
                            }),
                          });
                          setBranchForm((p) => ({ ...p, name: '', code: '' }));
                        }, 'Branch added.');
                      }}
                      className="grid grid-cols-2 gap-2.5"
                    >
                      <input type="text" required placeholder="Branch Name" value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} className="col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="text" required placeholder="Branch Code" value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <select value={branchForm.courseId} onChange={(e) => setBranchForm({ ...branchForm, courseId: e.target.value })} className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                        {data.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                      </select>
                      <button type="submit" className="col-span-2 py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-lg">Add Branch</button>
                    </form>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display text-sm font-bold text-[#0F2942] mb-3">Add Subject</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runAction(async () => {
                          await apiFetch('/api/admin/subjects', token, {
                            method: 'POST',
                            body: JSON.stringify({
                              name: subjectForm.name,
                              code: subjectForm.code,
                              credits: Number(subjectForm.credits),
                              courseId: Number(subjectForm.courseId),
                              branchId: Number(subjectForm.branchId),
                              semesterId: Number(subjectForm.semesterId),
                            }),
                          });
                          setSubjectForm((p) => ({ ...p, name: '', code: '' }));
                        }, 'Subject added.');
                      }}
                      className="grid grid-cols-2 gap-2.5"
                    >
                      <input type="text" required placeholder="Subject Name" value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} className="col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="text" required placeholder="Subject Code" value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <select value={subjectForm.courseId} onChange={(e) => setSubjectForm({ ...subjectForm, courseId: e.target.value })} className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                        {data.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                      </select>
                      <select value={subjectForm.branchId} onChange={(e) => setSubjectForm({ ...subjectForm, branchId: e.target.value })} className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                        {data.branches.filter((b) => String(b.course_id) === subjectForm.courseId).map((b) => (
                          <option key={b.id} value={b.id}>{b.code}</option>
                        ))}
                      </select>
                      <select value={subjectForm.semesterId} onChange={(e) => setSubjectForm({ ...subjectForm, semesterId: e.target.value })} className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                        {data.semesters.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                      <button type="submit" className="col-span-2 py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-lg">Add Subject</button>
                    </form>
                  </div>
                </section>

                <section className="lg:col-span-7 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display text-sm font-bold text-[#0F2942] mb-3">Courses ({data.courses.length})</h2>
                    <div className="divide-y divide-slate-100 text-xs">
                      {data.courses.map((c) => (
                        <div key={c.id} className="py-2.5 flex items-center justify-between">
                          <div>
                            <strong className="text-slate-900">{c.name}</strong>
                            <span className="text-slate-500 ml-2 font-mono-num">{c.code} · {c.program_category} · {c.duration_semesters} Semesters</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void runAction(() => apiFetch(`/api/admin/courses/${c.id}`, token, { method: 'DELETE' }), 'Course removed.')}
                            className="text-slate-400 hover:text-red-600 p-1"
                            aria-label="Delete course"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display text-sm font-bold text-[#0F2942] mb-3">Registered Subjects ({data.subjects.length})</h2>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead><tr className="border-b border-slate-200 text-slate-500 text-left"><th className="py-2">Code</th><th className="py-2">Name</th><th className="py-2">Program</th><th className="py-2">Term</th><th className="py-2 text-right">Remove</th></tr></thead>
                        <tbody>
                          {data.subjects.map((s) => (
                            <tr key={s.id} className="border-b border-slate-100">
                              <td className="py-2 font-mono-num font-semibold">{s.code}</td>
                              <td className="py-2">{s.name}</td>
                              <td className="py-2">{s.course_code} · {s.branch_code}</td>
                              <td className="py-2">{s.semester_label}</td>
                              <td className="py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => void runAction(() => apiFetch(`/api/admin/subjects/${s.id}`, token, { method: 'DELETE' }), 'Subject removed.')}
                                  className="text-slate-400 hover:text-red-600 p-1"
                                  aria-label="Delete subject"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {tab === 'users' && (
              <div className="grid lg:grid-cols-12 gap-6">
                <section className="lg:col-span-4 space-y-6">
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display text-sm font-bold text-[#0F2942] mb-3">Assign Faculty to Subject</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runAction(async () => {
                          await apiFetch('/api/admin/assign-faculty', token, {
                            method: 'POST',
                            body: JSON.stringify({
                              facultyId: Number(assignForm.facultyId),
                              subjectId: Number(assignForm.subjectId),
                              academicYearId: Number(assignForm.academicYearId),
                            }),
                          });
                        }, 'Faculty assigned to subject.');
                      }}
                      className="space-y-2.5"
                    >
                      <select value={assignForm.facultyId} onChange={(e) => setAssignForm({ ...assignForm, facultyId: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                        {data.faculties.map((f) => <option key={f.id} value={f.id}>{f.full_name} ({f.employee_code})</option>)}
                      </select>
                      <select value={assignForm.subjectId} onChange={(e) => setAssignForm({ ...assignForm, subjectId: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                        {data.subjects.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}
                      </select>
                      <select value={assignForm.academicYearId} onChange={(e) => setAssignForm({ ...assignForm, academicYearId: e.target.value })} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                        {data.academicYears.map((y) => <option key={y.id} value={y.id}>{y.year_label}</option>)}
                      </select>
                      <button type="submit" className="w-full py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-lg">Assign Subject</button>
                    </form>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display text-sm font-bold text-[#0F2942] mb-3">Add Faculty Member</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runAction(async () => {
                          await apiFetch('/api/admin/faculty', token, {
                            method: 'POST',
                            body: JSON.stringify({ ...facultyForm, departmentId: Number(facultyForm.departmentId) || null }),
                          });
                          setFacultyForm((p) => ({ ...p, fullName: '', username: '', email: '', password: '', employeeCode: '' }));
                        }, 'Faculty member created.');
                      }}
                      className="grid grid-cols-2 gap-2"
                    >
                      <input type="text" required placeholder="Full Name" value={facultyForm.fullName} onChange={(e) => setFacultyForm({ ...facultyForm, fullName: e.target.value })} className="col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="text" required placeholder="Username" value={facultyForm.username} onChange={(e) => setFacultyForm({ ...facultyForm, username: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="text" required placeholder="Emp Code" value={facultyForm.employeeCode} onChange={(e) => setFacultyForm({ ...facultyForm, employeeCode: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="email" required placeholder="Email" value={facultyForm.email} onChange={(e) => setFacultyForm({ ...facultyForm, email: e.target.value })} className="col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="password" required placeholder="Password" value={facultyForm.password} onChange={(e) => setFacultyForm({ ...facultyForm, password: e.target.value })} className="col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <button type="submit" className="col-span-2 py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-lg">Create Faculty</button>
                    </form>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <h2 className="font-display text-sm font-bold text-[#0F2942] mb-3">Add Student</h2>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runAction(async () => {
                          await apiFetch('/api/admin/students', token, {
                            method: 'POST',
                            body: JSON.stringify({
                              ...studentForm,
                              courseId: Number(studentForm.courseId),
                              branchId: Number(studentForm.branchId),
                              semesterId: Number(studentForm.semesterId),
                              academicYearId: Number(studentForm.academicYearId),
                            }),
                          });
                          setStudentForm((p) => ({ ...p, fullName: '', username: '', email: '', password: '', registrationNumber: '' }));
                        }, 'Student created and enrolled.');
                      }}
                      className="grid grid-cols-2 gap-2"
                    >
                      <input type="text" required placeholder="Full Name" value={studentForm.fullName} onChange={(e) => setStudentForm({ ...studentForm, fullName: e.target.value })} className="col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="text" required placeholder="Reg Number" value={studentForm.registrationNumber} onChange={(e) => setStudentForm({ ...studentForm, registrationNumber: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="text" required placeholder="Username" value={studentForm.username} onChange={(e) => setStudentForm({ ...studentForm, username: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <input type="email" required placeholder="Email" value={studentForm.email} onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })} className="col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <select value={studentForm.courseId} onChange={(e) => setStudentForm({ ...studentForm, courseId: e.target.value })} className="px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                        {data.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                      </select>
                      <select value={studentForm.branchId} onChange={(e) => setStudentForm({ ...studentForm, branchId: e.target.value })} className="px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                        {data.branches.filter((b) => String(b.course_id) === studentForm.courseId).map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
                      </select>
                      <select value={studentForm.semesterId} onChange={(e) => setStudentForm({ ...studentForm, semesterId: e.target.value })} className="px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                        {data.semesters.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                      <input type="password" required placeholder="Password" value={studentForm.password} onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })} className="px-3 py-2 text-xs border border-slate-300 rounded-lg" />
                      <button type="submit" className="col-span-2 py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-lg">Create Student</button>
                    </form>
                  </div>
                </section>

                <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-[#0284C7]" />
                      <h2 className="font-display text-base font-bold text-[#0F2942]">Student Directory</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                        <input
                          type="text"
                          placeholder="Search name or reg no"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                      <select value={filterCourse} onChange={(e) => setFilterCourse(e.target.value)} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                        <option value="">All Courses</option>
                        {data.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
                      </select>
                      <select value={filterSemester} onChange={(e) => setFilterSemester(e.target.value)} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                        <option value="">All Semesters</option>
                        {data.semesters.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 text-left">
                          <th className="py-2 pr-3">Reg No</th>
                          <th className="py-2 pr-3">Name</th>
                          <th className="py-2 pr-3">Course / Branch</th>
                          <th className="py-2 pr-3">Semester</th>
                          <th className="py-2 text-right">Remove</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.students.map((st) => (
                          <tr key={st.id} className="border-b border-slate-100">
                            <td className="py-2.5 pr-3 font-mono-num font-semibold">{st.registration_number}</td>
                            <td className="py-2.5 pr-3 font-medium">{st.full_name}</td>
                            <td className="py-2.5 pr-3">{st.course_code} · {st.branch_code}</td>
                            <td className="py-2.5 pr-3">{st.semester_label}</td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => void runAction(() => apiFetch(`/api/admin/students/${st.id}`, token, { method: 'DELETE' }), 'Student removed.')}
                                className="text-slate-400 hover:text-red-600 p-1"
                                aria-label="Delete student"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {tab === 'exams' && (
              <div className="space-y-6">
                <section className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-base font-bold text-[#0F2942] mb-4">Scheduled Examinations</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 text-left">
                          <th className="py-2 pr-3">Title</th>
                          <th className="py-2 pr-3">Subject</th>
                          <th className="py-2 pr-3">Course / Term</th>
                          <th className="py-2 pr-3 text-right">Paper Marks</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.examinations.map((ex) => (
                          <tr key={ex.id} className="border-b border-slate-100">
                            <td className="py-2.5 pr-3 font-semibold text-slate-900">{ex.title}</td>
                            <td className="py-2.5 pr-3">{ex.subject_code} · {ex.subject_name}</td>
                            <td className="py-2.5 pr-3">{ex.course_code} · {ex.semester_label}</td>
                            <td className="py-2.5 pr-3 text-right font-mono-num">{ex.total_question_marks} / {ex.maximum_marks}</td>
                            <td className="py-2.5">{ex.published ? (ex.results_published ? 'Results Published' : 'Published') : 'Draft'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="font-display text-base font-bold text-[#0F2942] mb-4">Student Results Ledger</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 text-left">
                          <th className="py-2 pr-3">Reg No</th>
                          <th className="py-2 pr-3">Student</th>
                          <th className="py-2 pr-3">Examination</th>
                          <th className="py-2 pr-3 text-right">Marks</th>
                          <th className="py-2 pr-3 text-right">Percentage</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2">Published</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.results.map((r) => (
                          <tr key={r.id} className="border-b border-slate-100">
                            <td className="py-2.5 pr-3 font-mono-num">{r.registration_number}</td>
                            <td className="py-2.5 pr-3 font-medium">{r.student_name}</td>
                            <td className="py-2.5 pr-3">{r.exam_title}</td>
                            <td className="py-2.5 pr-3 text-right font-mono-num">{r.total_marks_obtained} / {r.maximum_marks}</td>
                            <td className="py-2.5 pr-3 text-right font-mono-num">{r.percentage}%</td>
                            <td className={`py-2.5 pr-3 font-bold ${r.passed ? 'text-emerald-700' : 'text-red-700'}`}>{r.passed ? 'PASS' : 'FAIL'}</td>
                            <td className="py-2.5">{r.published ? 'Yes' : 'Pending'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
