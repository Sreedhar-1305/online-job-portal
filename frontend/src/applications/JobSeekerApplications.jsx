import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { applicationRequest, applicationStatuses } from './applicationsApi.js';
import { useApplicationData } from './useApplicationData.js';

export function ResumeLibrary() {
  const { data, error } = useApplicationData('/api/resumes');
  const [uploads, setUploads] = useState([]);
  const [message, setMessage] = useState('');
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const versions = [...uploads, ...(data ?? []).filter(resume => !uploads.some(item => item.id === resume.id))];

  async function upload(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const file = fields.get('file');
    setFailure('');
    setMessage('');
    if (file.size > 5 * 1024 * 1024) {
      setFailure('Choose a PDF that is 5 MB or smaller.');
      return;
    }
    setBusy(true);
    try {
      const resume = await applicationRequest('/api/resumes', { method: 'POST', data: fields });
      setUploads(current => [resume, ...current]);
      form.reset();
      setMessage('Résumé uploaded.');
    } catch (problem) {
      setFailure([400, 413].includes(problem.status)
        ? 'Choose a valid PDF that is 5 MB or smaller.'
        : 'The résumé could not be uploaded. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel application-panel" id="resumes">
      <h2>Résumés</h2>
      <p className="hint">Upload a PDF up to 5 MB. Choose a saved résumé when you apply.</p>
      <form onSubmit={upload}>
        <p><label>Résumé PDF <input type="file" name="file" accept=".pdf,application/pdf" required disabled={busy} /></label></p>
        <button type="submit" disabled={busy}>Upload résumé</button>
      </form>
      {message && <p role="status">{message}</p>}
      {failure && <p role="alert">{failure}</p>}
      {error && <p role="alert">Your uploaded résumés could not be loaded.</p>}
      {versions.length > 0 && (
        <ul>
          {versions.map(resume => (
            <li key={resume.id}><a href={'/api/resumes/' + resume.id}>{resume.fileName}</a></li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ApplicationHistory() {
  const { data, error } = useApplicationData('/api/applications');

  return (
    <section id="applications" className="panel application-panel">
      <h2>My applications</h2>
      {data?.length > 0 && <div className="application-summary">
        <span>Total applied <strong>{data.length}</strong></span>
        <span>Awaiting review <strong>{data.filter(item => item.status === 'SUBMITTED').length}</strong></span>
        <span>Declined <strong>{data.filter(item => item.status === 'REJECTED').length}</strong></span>
      </div>}
      {error && <p role="alert">Your applications could not be loaded.</p>}
      {!error && !data && <p role="status">Loading applications…</p>}
      {data?.length === 0 && <p>You haven’t applied to any jobs yet. <Link to="/jobs">Browse jobs</Link></p>}
      {data?.some(application => application.status === 'PENDING') &&
        <p>Refresh this page to check pending submissions.</p>}
      {data?.length > 0 && (
        <ul className="job-list">
          {data.map(application => (
            <li key={application.id}>
              <strong>{application.jobTitle || 'Job application'}</strong>
      {application.compensation && <span className="pay">{application.compensation}</span>}
              <p><span className="badge" data-status={application.status}>{applicationStatuses[application.status]}</span></p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function ApplyForm({ jobId }) {
  const { data: resumes, error } = useApplicationData('/api/resumes');
  const [busy, setBusy] = useState(false);
  const [submission, setSubmission] = useState(null);
  const [failure, setFailure] = useState('');

  async function apply(event) {
    event.preventDefault();
    const resumeId = new FormData(event.currentTarget).get('resumeId');
    setFailure('');
    setBusy(true);
    try {
      setSubmission(await applicationRequest('/api/applications', {
        method: 'POST', data: { jobId, resumeId },
      }));
    } catch (problem) {
      setFailure(problem.status === 409
        ? 'This job is closed or you already applied. Check My applications.'
        : 'The application could not be submitted. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel application-panel">
      <h2>Apply for this job</h2>
      {error && <p role="alert">Your résumés could not be loaded.</p>}
      {!error && !resumes && <p role="status">Loading résumés…</p>}
      {resumes?.length === 0 && <p><Link to="/job-seeker#resumes">Upload a résumé</Link> to apply.</p>}
      {resumes?.length > 0 && !submission && (
        <form onSubmit={apply}>
          <p>
            <label>
              Select résumé
              <select name="resumeId" required disabled={busy}>
                {resumes.map(resume => (
                  <option key={resume.id} value={resume.id}>
                    {resume.fileName} · {new Date(resume.uploadedAt).toLocaleString()}
                  </option>
                ))}
              </select>
            </label>
          </p>
          {failure && <p role="alert">{failure}</p>}
          <button type="submit" disabled={busy}>Submit application</button>
        </form>
      )}
      {submission && (
        <p role="status">
          {submission.status === 'PENDING' ? 'Application awaiting confirmation.' : 'Application submitted.'}
          {' '}<Link to="/job-seeker">View my applications</Link>
        </p>
      )}
    </section>
  );
}




