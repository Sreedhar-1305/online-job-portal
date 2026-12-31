import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom';
import { Login } from './auth/Login.jsx';
import { Register } from './auth/Register.jsx';
import { getSession, submitAuth } from './auth/authApi.js';
import { PortalAccess, portalRoutes } from './auth/PortalAccess.jsx';
import { JobSeekerPortal } from './portals/job-seeker/JobSeekerPortal.jsx';
import { EmployerPortal } from './portals/employer/EmployerPortal.jsx';
import { AdminPortal } from './portals/admin/AdminPortal.jsx';
import { Home } from './components/Home.jsx';
import { JobBoard, JobDetails } from './jobs/JobBoard.jsx';
import '@fontsource-variable/inter/index.css';
import './styles.css';

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getSession()
      .then(setSession)
      .catch(() => setError('The Authentication service is unavailable.'))
      .finally(() => setLoading(false));
  }, []);

  async function signOut() {
    setError('');
    try {
      await submitAuth('logout', {});
      setSession(null);
    } catch {
      setError('Sign-out failed. Try again.');
    }
  }

  function portal(role, screen) {
    if (loading) return <p role="status">Checking your session…</p>;
    return <PortalAccess role={role} session={session}>{screen}</PortalAccess>;
  }

  return (
    <>
    <header className="site-header">
      <nav aria-label="Main navigation">
        <Link className="brand" to="/"><svg aria-hidden="true" viewBox="0 0 44 36"><path fill="#204fd8" d="M0 33 18 2h9L9 33zm14 0L29 7l15 26H34l-5-10-6 10z"/></svg>Online Job Portal</Link>
        <div className={session ? "nav-links member" : "nav-links"}>
        <NavLink to="/jobs"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V4h8v3M2 12q10 4 20 0M12 12v4"/></svg>Browse jobs</NavLink>
        {session ? (
          <>
            <NavLink to={portalRoutes[session.role]}>My portal</NavLink>
            <button type="button" onClick={signOut}>Sign out</button>
          </>
        ) : !loading && <NavLink className="signin" to="/login">Sign in</NavLink>}
        </div>
      </nav>
    </header>
    <main className="shell">
      {error && <p role="alert">{error}</p>}
      <Routes>
        <Route index element={<Home />} />
        <Route path="jobs" element={<JobBoard />} />
        <Route path="jobs/:id" element={<JobDetails session={session} sessionLoading={loading} />} />
        {['admin','job-seeker'].map(kind =>
          <Route key={kind} path={kind + '/login'} element={loading ? <p role="status">Checking your session…</p> :
            <Login key={kind} kind={kind} session={session} onSignIn={setSession} />} />)}
        <Route path="login" element={loading ? <p role="status">Checking your session…</p> : <Login session={session} onSignIn={setSession} />} />
        <Route path="register" element={loading ? <p role="status">Checking your session…</p> : <Register session={session} />} />
        <Route path="job-seeker" element={portal('JOB_SEEKER', <JobSeekerPortal />)} />
        <Route path="employer" element={portal('EMPLOYER', <EmployerPortal />)} />
        <Route path="admin" element={portal('ADMIN', <AdminPortal />)} />
        <Route path="*" element={<section className="panel"><h1>Page not found</h1><Link className="button" to="/jobs">Browse jobs</Link></section>} />
      </Routes>
    </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);



