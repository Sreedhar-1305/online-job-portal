import { GoogleButton } from './GoogleButton.jsx';
import { PasswordField } from './PasswordField.jsx';
import { Landscape } from '../components/Landscape.jsx';
import React, { useState } from 'react';
import { PageTitle } from '../components/PageTitle.jsx';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { getSession, submitAuth } from './authApi.js';
import { portalRoutes } from './PortalAccess.jsx';

export function Login({ session, onSignIn, kind }) {
  const admin = kind === 'admin';
  const seeker = kind === 'job-seeker';
  const { state } = useLocation();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (session) {
    const portal = portalRoutes[session.role];
    const returnTo = state?.returnTo;
    const pathname = returnTo?.split(/[?#]/)[0];
    const isJobDetail = session.role === 'JOB_SEEKER' && /^\/jobs\/[a-f0-9-]{36}$/.test(pathname ?? '');
    const allowed = pathname === portal || pathname?.startsWith(portal + '/') || isJobDetail;
    return <Navigate replace to={allowed ? returnTo : portal} />;
  }

  async function signIn(action, fields) {


    setSubmitting(true);
    setError('');
    try {
      await submitAuth(kind ? action + '/' + kind : action, fields);
      const currentSession = await getSession();
      if (!currentSession) {
        setError('The sign-in session could not be started. Try again.');
        return;
      }
      onSignIn(currentSession);
    } catch (failure) {
      setError(action === 'google' ? 'Use a verified Gmail or Google Workspace address for an existing job seeker or employer account.' : failure.status === 401 ? 'Check your email, password and sign-in page.' : 'Sign-in is unavailable. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="entry">
      <Landscape />
      <div className="auth-panel">
      <PageTitle>{admin ? 'Admin sign in' : seeker ? 'Job seeker sign in' : 'Welcome back'}</PageTitle>
      <p>{admin ? 'Use your existing administrator account.' : seeker ? 'Manage your résumés and track applications.' : 'Sign in to your Online Job Portal account.'}</p>
      {state?.registered && <p role="status">Account created. Sign in to continue.</p>}
      <form onSubmit={event => { event.preventDefault(); signIn('login', new FormData(event.currentTarget)); }}>
        <p><label>Email <input name="email" placeholder="you@example.com" type="email" autoComplete="username" maxLength={254} required /></label></p>
        <PasswordField />
        {error && <p role="alert">{error}</p>}
        <button disabled={submitting} type="submit">Sign in</button>
        {!admin && <GoogleButton disabled={submitting} onCredential={credential => signIn('google', { credential })} />}
      </form>
      {!admin && <p>New here? <Link to="/register">Create an account</Link></p>}
      <nav className="login-links" aria-label="Other sign-in pages">
        {!seeker && <Link to="/job-seeker/login" state={state}>Job seeker sign in</Link>}
        {kind && <Link to="/login">Employer sign in</Link>}
        {!admin && <Link to="/admin/login">Admin sign in</Link>}
      </nav>
      </div>
    </section>
  );
}



