import { PasswordField } from './PasswordField.jsx';
import { Landscape } from '../components/Landscape.jsx';
import React, { useState } from 'react';
import { PageTitle } from '../components/PageTitle.jsx';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { submitAuth } from './authApi.js';
import { portalRoutes } from './PortalAccess.jsx';

export function Register({ session }) {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (session) return <Navigate replace to={portalRoutes[session.role]} />;

  async function register(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    fields.delete('confirmPassword');
    setSubmitting(true);
    setError('');
    try {
      await submitAuth('register', fields);
      navigate('/login', { replace: true, state: { registered: true } });
    } catch (failure) {
      if (failure.status === 409) {
        setError('An account already exists for this email.');
      } else if (failure.status === 400) {
        setError('Check your email and choose a password of at least 12 characters and at most 72 bytes.');
      } else {
        setError('Registration is unavailable. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="entry">
      <Landscape />
      <div className="auth-panel">
      <PageTitle>Create an account</PageTitle>
      <form onSubmit={register} onInput={event => {
        const { password, confirmPassword } = event.currentTarget.elements;
        confirmPassword.setCustomValidity(confirmPassword.value && password.value !== confirmPassword.value
          ? "Passwords do not match." : "");
      }}>
        <p><label>Email <input name="email" placeholder="you@example.com" type="email" autoComplete="email" maxLength={254} required /></label></p>
        <PasswordField creating />
        <PasswordField creating confirm />
        <p>
          <label>
            Account type{' '}
            <select name="role">
              <option value="JOB_SEEKER">Job seeker</option>
              <option value="EMPLOYER">Employer</option>
            </select>
          </label>
        </p>
        {error && <p role="alert">{error}</p>}
        <button disabled={submitting} type="submit">Create account</button>
      </form>
      <p>Already registered? <Link to="/login">Sign in</Link></p>
      </div>
    </section>
  );
}



