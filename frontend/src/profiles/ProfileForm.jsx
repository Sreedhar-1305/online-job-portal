import { CareerProfile } from './CareerProfile.jsx';
import React, { useEffect, useState } from 'react';
import { csrfHeaders } from '../auth/authApi.js';

export function ProfileForm({ endpoint, nameLabel, detailsLabel }) {
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Profile unavailable');
        return response.json();
      })
      .then(setProfile)
      .catch(failure => {
        if (failure.name !== 'AbortError') setError('The profile could not be loaded.');
      });
    return () => controller.abort();
  }, [endpoint]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...await csrfHeaders() },
        body: JSON.stringify(profile),
      });
      if (!response.ok) throw new Error('Profile could not be saved');
      setProfile(await response.json());
      setMessage('Profile saved.');
    } catch {
      setError('The profile could not be saved. Check your session and try again.');
    } finally {
      setSaving(false);
    }
  }

  if (!profile) {
    return error ? <p role="alert">{error}</p> : <p role="status">Loading profile…</p>;
  }
  if (endpoint === "/api/me/profile") return <CareerProfile profile={profile} setProfile={setProfile}/>;
  return (
    <form onSubmit={save}>
      <p>
        <label>
          {nameLabel}{' '}
          <input required maxLength={120} value={profile.name} disabled={saving}
            onChange={event => setProfile({ ...profile, name: event.target.value })} />
        </label>
      </p>
      <p>
        <label>
          {detailsLabel}{' '}
          <textarea maxLength={2000} value={profile.details} disabled={saving}
            onChange={event => setProfile({ ...profile, details: event.target.value })} />
        </label>
      </p>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <button type="submit" disabled={saving}>Save profile</button>
    </form>

  );
}

