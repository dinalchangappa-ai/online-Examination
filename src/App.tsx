import { useState } from 'react';
import { AuthPortal } from './components/AuthPortal';
import { AdminDashboard } from './components/AdminDashboard';
import { FacultyDashboard } from './components/FacultyDashboard';
import { StudentDashboard } from './components/StudentDashboard';
import { ExamRunner } from './components/ExamRunner';
import type { AuthUser } from './types';

export default function App() {
  // Keep auth token strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeAttemptId, setActiveAttemptId] = useState<number | null>(null);

  const handleLogin = (newToken: string, loggedUser: AuthUser) => {
    setToken(newToken);
    setUser(loggedUser);
    setActiveAttemptId(null);
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setActiveAttemptId(null);
  };

  if (!token || !user) {
    return <AuthPortal onLoginSuccess={handleLogin} />;
  }

  if (user.role === 'STUDENT' && activeAttemptId !== null) {
    return (
      <ExamRunner
        token={token}
        attemptId={activeAttemptId}
        onSubmitted={() => setActiveAttemptId(null)}
        onExit={() => setActiveAttemptId(null)}
      />
    );
  }

  if (user.role === 'ADMIN') {
    return <AdminDashboard token={token} user={user} onLogout={handleLogout} />;
  }

  if (user.role === 'FACULTY') {
    return <FacultyDashboard token={token} user={user} onLogout={handleLogout} />;
  }

  return (
    <StudentDashboard
      token={token}
      user={user}
      onStartAttempt={(attemptId) => setActiveAttemptId(attemptId)}
      onLogout={handleLogout}
    />
  );
}
