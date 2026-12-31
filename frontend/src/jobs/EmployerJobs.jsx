import React, { useEffect, useState } from 'react';
import { EmploymentOptions } from './JobBoard.jsx';
import { employmentTypes, jobRequest } from './jobsApi.js';
import { EmployerApplications } from '../applications/EmployerApplications.jsx';

const endpoint = '/api/employer/jobs';
const statusLabels = { DRAFT: 'Draft', PUBLISHED: 'Published', CLOSED: 'Closed' };

export function EmployerJobs() {
  const [jobs, setJobs] = useState(null);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reviewing, setReviewing] = useState(null);

  useEffect(() => {
    const request = new AbortController();
    jobRequest(endpoint, { signal: request.signal })
      .then(setJobs)
      .catch(failure => {
        if (failure.name !== 'AbortError') setError('Your job posts could not be loaded.');
      });
    return () => request.abort();
  }, []);

  async function change(path, method, message, data) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await jobRequest(path, { method, data });
      setJobs(current => current.some(job => job.id === saved.id)
        ? current.map(job => job.id === saved.id ? saved : job)
        : [saved, ...current]);
      setEditing(null);
      setNotice(message);
    } catch (failure) {
      if (failure.status === 409 && path === endpoint) {
        setError('Save your company profile before creating a job.');
      } else if ([404, 409].includes(failure.status)) {
        setError('This job changed. Reload the page to see its current state.');
      } else {
        setError('The job post could not be saved. Check the fields and your session, then try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (editing.id) change(endpoint + '/' + editing.id, 'PUT', 'Job updated.', fields);
    else change(endpoint, 'POST', 'Draft created.', fields);
  }

  return (
    <section id="posts" className="panel employer-jobs">
      <h2>Job posts</h2>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!jobs && !error && <p role="status">Loading job posts…</p>}
      {jobs && !editing && (
        <button type="button" disabled={busy} onClick={() => { setError(''); setEditing({}); }}>
          Create job post
        </button>
      )}
      {editing && (
        <form key={editing.id ?? 'new'} onSubmit={save}>
          <h3>{editing.id ? 'Edit job post' : 'New job post'}</h3>
          <fieldset disabled={busy}>
            <p><label>Job title <input name="title" maxLength={120} required defaultValue={editing.title} /></label></p>
            <p><label>Location or remote <input name="location" maxLength={120} required defaultValue={editing.location} /></label></p>
            <p>
              <label>
                Employment type
                <select name="employmentType" required defaultValue={editing.employmentType ?? ''}>
                  <option value="" disabled>Select a type</option>
                  <EmploymentOptions />
                </select>
              </label>
            </p>
            <p><label>Salary package (optional)<input name="compensation" maxLength={80} placeholder="e.g. ₹8–12 LPA" defaultValue={editing.compensation ?? ""} /></label></p>
            <p><label>Job description <textarea name="description" maxLength={6000} required defaultValue={editing.description} /></label></p>
            <div className="job-actions">
              <button type="submit">{editing.id ? 'Save changes' : 'Save draft'}</button>
              <button type="button" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </fieldset>
        </form>
      )}
      {jobs?.length === 0 && !editing && <p>No job posts yet.</p>}
      {jobs?.length > 0 && (
        <ul className="job-list">
          {jobs.map(job => (
            <li key={job.id} className="job-management-row">
              <h3>{job.title}</h3>
              {job.compensation && <span className="pay">{job.compensation}</span>}
              <p><span className="badge" data-status={job.status}>{statusLabels[job.status]}</span> · {job.location} · {employmentTypes[job.employmentType]}</p>
              <div className="job-actions">
                {job.status !== 'CLOSED' && <button type="button" disabled={busy || !!editing} onClick={() => { setError(''); setEditing(job); }}>Edit</button>}
                {job.status === 'DRAFT' && <button type="button" disabled={busy || !!editing} onClick={() => change(endpoint + '/' + job.id + '/publish', 'POST', 'Job published.')}>Publish</button>}
                {job.status === 'PUBLISHED' && <button type="button" disabled={busy || !!editing} onClick={() => change(endpoint + '/' + job.id + '/close', 'POST', 'Job closed.')}>Close job</button>}
                {job.status !== 'DRAFT' && (
                  <button type="button" aria-expanded={reviewing === job.id}
                    onClick={() => setReviewing(current => current === job.id ? null : job.id)}>
                    {reviewing === job.id ? 'Hide applications' : 'View applications'}
                  </button>
                )}
              </div>
              {reviewing === job.id && <EmployerApplications jobId={job.id} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}


