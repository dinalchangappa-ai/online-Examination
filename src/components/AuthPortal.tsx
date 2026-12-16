import React, { useEffect, useState } from 'react';
import { BookOpen, GraduationCap, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../api';
import type { AcademicYear, AuthUser, Branch, Course, Semester } from '../types';

interface AuthPortalProps {
  onLoginSuccess: (token: string, user: AuthUser) => void;
}

const DEMO_ACCOUNTS = [
  { label: 'Admin', username: 'admin', pass: 'Admin@123', meta: 'System Controller' },
  { label: 'Faculty (CS)', username: 'faculty_cs', pass: 'Faculty@123', meta: 'Prof. Ananya Sharma' },
  { label: 'Faculty (Mech)', username: 'faculty_mech', pass: 'Faculty@123', meta: 'Prof. Vikram Patel' },
  { label: 'Engg CSE Sem 5', username: 'student_cse', pass: 'Student@123', meta: '1CR22CS014' },
  { label: 'Diploma Mech Sem 4', username: 'student_dip', pass: 'Student@123', meta: '22DME041' },
  { label: 'BCA Sem 3', username: 'student_bca', pass: 'Student@123', meta: '23BCA019' },
  { label: 'B.Com Sem 2', username: 'student_bcom', pass: 'Student@123', meta: '24BCM033' },
  { label: 'MCA Sem 1', username: 'student_mca', pass: 'Student@123', meta: '25MCA007' },
];

export const AuthPortal: React.FC<AuthPortalProps> = ({ onLoginSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // Registration state
  const [courses, setCourses] = useState<Course[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [regForm, setRegForm] = useState({
    fullName: '',
    registrationNumber: '',
    username: '',
    email: '',
    password: '',
    phone: '',
    courseId: '',
    branchId: '',
    semesterId: '',
    academicYearId: '',
  });

  useEffect(() => {
    apiFetch<{
      courses: Course[];
      branches: Branch[];
      semesters: Semester[];
      academicYears: AcademicYear[];
    }>('/api/public/metadata', null)
      .then((data) => {
        setCourses(data.courses);
        setBranches(data.branches);
        setSemesters(data.semesters);
        setYears(data.academicYears);
        if (data.courses[0]) {
          const firstCourse = data.courses[0];
          const matchingBranch = data.branches.find((b) => b.course_id === firstCourse.id);
          setRegForm((prev) => ({
            ...prev,
            courseId: String(firstCourse.id),
            branchId: matchingBranch ? String(matchingBranch.id) : '',
            semesterId: data.semesters[0] ? String(data.semesters[0].id) : '',
            academicYearId: data.academicYears[0] ? String(data.academicYears[0].id) : '',
          }));
        }
      })
      .catch(() => undefined);
  }, []);

  const filteredBranches = branches.filter((b) => String(b.course_id) === regForm.courseId);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', null, {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      onLoginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/register', null, {
        method: 'POST',
        body: JSON.stringify({
          ...regForm,
          courseId: Number(regForm.courseId),
          branchId: Number(regForm.branchId),
          semesterId: Number(regForm.semesterId),
          academicYearId: Number(regForm.academicYearId),
        }),
      });
      onLoginSuccess(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (u: string, p: string) => {
    setMode('login');
    setUsername(u);
    setPassword(p);
    setError(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Bar Contract: Brand wordmark — clean links — 1 primary CTA */}
      <header className="bg-[#0F2942] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a href="#top" className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            ONLINE EXAMINATION SYSTEM
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm text-sky-100/90">
            <a href="#programs" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Courses
            </a>
            <a href="#standards" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Exam Standards
            </a>
            <a href="#demo-access" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Demo Accounts
            </a>
          </nav>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
              className="px-4 py-2 text-xs font-semibold bg-white text-[#0F2942] rounded-lg hover:bg-sky-50 transition-colors whitespace-nowrap shrink-0"
            >
              {mode === 'login' ? 'Student Registration' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-10">
        <div className="grid lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Hero & Academic Overview */}
          <div className="lg:col-span-7 flex flex-col justify-between bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="relative h-64 sm:h-72 bg-[#0F2942] overflow-hidden">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/hero_academic_portal_1797415596573.jpg"
                  alt="University digital examination hall"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#0F2942] via-[#163A5C] to-[#0284C7] flex items-center justify-center">
                  <GraduationCap className="w-16 h-16 text-sky-200" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F2942]/90 via-[#0F2942]/35 to-transparent flex flex-col justify-end p-6 sm:p-8">
                <p className="text-xs font-medium text-sky-200 mb-1">Academic Internal Assessment Portal</p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white text-balance">
                  Smart Assessments. Better Learning. Digital Examinations.
                </h1>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div id="programs" className="grid sm:grid-cols-3 gap-6 pb-6 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2 text-[#0F2942] font-semibold text-sm mb-1">
                    <GraduationCap className="w-4 h-4 text-[#0284C7]" />
                    <span>Multi-Course</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Engineering, Degree (BCA, BBA, B.Com), Diploma, MCA, MBA, and B.Ed programs.
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-[#0F2942] font-semibold text-sm mb-1">
                    <ShieldCheck className="w-4 h-4 text-[#0284C7]" />
                    <span>50-Mark Standard</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Every IA-1, IA-2, IA-3, Model, and Unit paper strictly enforces a 50-mark minimum.
                  </p>
                </div>
                <div>
                  <div className="flex items-center gap-2 text-[#0F2942] font-semibold text-sm mb-1">
                    <BookOpen className="w-4 h-4 text-[#0284C7]" />
                    <span>Hybrid Evaluation</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Instant grading for MCQ & True/False with faculty evaluation for descriptive answers.
                  </p>
                </div>
              </div>

              {/* Quick Demo Account Selector */}
              <div id="demo-access">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-sm font-bold text-[#0F2942]">
                    Quick Demonstration Accounts
                  </h2>
                  <span className="text-xs text-slate-500">Click any role to autofill credentials</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.username}
                      type="button"
                      onClick={() => fillDemo(acc.username, acc.pass)}
                      className="text-left p-2.5 rounded-lg border border-slate-200 hover:border-[#0284C7] hover:bg-sky-50/50 transition-colors"
                    >
                      <div className="text-xs font-semibold text-[#0F2942] truncate">{acc.label}</div>
                      <div className="text-[11px] text-slate-500 font-mono-num truncate">{acc.meta}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right Sign In / Student Registration Panel */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(null); }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    mode === 'login' ? 'bg-white text-[#0F2942] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Portal Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); setError(null); }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    mode === 'register' ? 'bg-white text-[#0F2942] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Student Registration
                </button>
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                  {error}
                </div>
              )}

              {mode === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0F2942]">Sign in to your account</h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Access your Admin, Faculty, or Student examination workspace.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Username</label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. admin, faculty_cs, student_cse"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 bg-[#0F2942] hover:bg-[#163A5C] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
                  >
                    {loading ? 'Signing in...' : 'Sign In'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0F2942]">Student Registration</h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Enroll in your academic course, branch, and semester.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={regForm.fullName}
                        onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Registration No</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 1CR23CS045"
                        value={regForm.registrationNumber}
                        onChange={(e) => setRegForm({ ...regForm, registrationNumber: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Username</label>
                      <input
                        type="text"
                        required
                        value={regForm.username}
                        onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                      <input
                        type="email"
                        required
                        value={regForm.email}
                        onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
                      <select
                        required
                        value={regForm.courseId}
                        onChange={(e) => {
                          const cid = e.target.value;
                          const firstB = branches.find((b) => String(b.course_id) === cid);
                          setRegForm({ ...regForm, courseId: cid, branchId: firstB ? String(firstB.id) : '' });
                        }}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Branch</label>
                      <select
                        required
                        value={regForm.branchId}
                        onChange={(e) => setRegForm({ ...regForm, branchId: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {filteredBranches.map((b) => (
                          <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Semester</label>
                      <select
                        required
                        value={regForm.semesterId}
                        onChange={(e) => setRegForm({ ...regForm, semesterId: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {semesters.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year</label>
                      <select
                        required
                        value={regForm.academicYearId}
                        onChange={(e) => setRegForm({ ...regForm, academicYearId: e.target.value })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {years.map((y) => (
                          <option key={y.id} value={y.id}>{y.year_label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 6 chars)</label>
                    <input
                      type="password"
                      minLength={6}
                      required
                      value={regForm.password}
                      onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 bg-[#0F2942] hover:bg-[#163A5C] text-white text-sm font-semibold rounded-lg transition-colors"
                  >
                    {loading ? 'Creating Account...' : 'Create Student Account'}
                  </button>
                </form>
              )}
            </div>

            <div id="standards" className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
              <span>Role-based encrypted authentication</span>
              <span className="font-mono-num">Spring Boot + MySQL Ready</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
