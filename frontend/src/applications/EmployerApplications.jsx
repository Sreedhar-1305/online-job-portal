import React, { useState } from 'react';
import { applicationRequest, applicationStatuses } from './applicationsApi.js';
import { useApplicationData } from './useApplicationData.js';

const reviewStatuses = ['UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'HIRED'];

function ApplicationReview({ application }) {
  const [savedStatus, setSavedStatus] = useState(application.status);
  const [status, setStatus] = useState(application.status);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const path = '/api/employer/applications/' + application.id;

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const updated = await applicationRequest(path, { method: 'PATCH', data: { status } });
      setSavedStatus(updated.status);
      setStatus(updated.status);
      setMessage('Status updated.');
    } catch (failure) {
      setError(failure.status === 409
        ? 'The status changed elsewhere. Reopen this list and try again.'
        : 'The status could not be updated.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="job-management-row">
      <h4>{application.applicantEmail}</h4>
      {application.compensation && <span className="pay">{application.compensation}</span>}
      <p><span className="badge" data-status={savedStatus}>{applicationStatuses[savedStatus]}</span> · <a href={path + '/resume'}>Download submitted résumé</a></p>
      <form onSubmit={save}>
        <p>
          <label>
            Application status
            <select value={status} onChange={event => setStatus(event.target.value)} disabled={busy}>
              {savedStatus === 'SUBMITTED' && <option value="SUBMITTED" disabled>Submitted</option>}
              {reviewStatuses.map(value => <option key={value} value={value}>{applicationStatuses[value]}</option>)}
            </select>
          </label>
        </p>
        <button type="submit" disabled={busy || status === savedStatus}>Save status</button>
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
      </form>
    </li>
  );
}

export function EmployerApplications({ jobId }) {
  const { data, error } = useApplicationData('/api/employer/applications?jobId=' + encodeURIComponent(jobId));
  return (
    <section className="application-panel">
      <h3>Applications</h3>
      {error && <p role="alert">Applications could not be loaded.</p>}
      {!error && !data && <p role="status">Loading applications…</p>}
      {data?.length === 0 && <p>No applications yet.</p>}
      {data?.length > 0 && (
        <ul className="job-list">
          {data.map(application => <ApplicationReview key={application.id} application={application} />)}
        </ul>
      )}
    </section>
  );
}

