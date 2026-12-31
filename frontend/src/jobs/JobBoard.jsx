import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';

import { PageTitle } from '../components/PageTitle.jsx';
import { ApplyForm } from '../applications/JobSeekerApplications.jsx';
import { employmentTypes, jobRequest } from './jobsApi.js';

export function EmploymentOptions() {
  return Object.entries(employmentTypes).map(([value, label]) =>
    <option key={value} value={value}>{label}</option>);
}

function useJobs(path) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const request = new AbortController();
    jobRequest(path, { signal: request.signal })
      .then(data => setResult({ path, data }))
      .catch(error => {
        if (error.name !== 'AbortError') setResult({ path, error });
      });
    return () => request.abort();
  }, [path]);
  return result?.path === path ? result : {};
}

function Icon({ path }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>;
}

export function JobBoard() {
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page') || 0);
  const { data, error } = useJobs('/api/jobs?' + params.toString());

  const [grid, setGrid] = useState(false);
  const [preview, setPreview] = useState(null);
  const dialog = useRef(null);
  const timer = useRef(null);
  const form = useRef(null);
  const filters = ['q', 'location', 'employmentType'];
  useEffect(() => {
    for (const input of form.current.elements) {
      if (input.name && input.value.trim() !== (params.get(input.name) || '')) {
        input.value = params.get(input.name) || '';
      }
    }
    return () => clearTimeout(timer.current);
  }, [params]);

  function search(event) {
    if (event.type === 'submit') event.preventDefault();
    clearTimeout(timer.current);
    const fields = [...new FormData(form.current)]
      .map(([key, value]) => [key, value.trim()])
      .filter(([, value]) => value);
    const query = new URLSearchParams(fields);
    if (event.type === 'submit') setParams(query);
    else timer.current = setTimeout(() => setParams(query, { replace:true }), 350);
  }

  function goToPage(next) {
    const query = new URLSearchParams(params);
    if (next === 0) query.delete('page');
    else query.set('page', next);
    setParams(query);
  }

  const active = filters.filter(key => params.get(key));
  return (
    <>
      <section className="flight">
        <svg className="sky" aria-hidden="true" viewBox="0 0 560 240">
          <defs>
            <linearGradient id="wing" x2="1" y2="1"><stop stopColor="#70aaff"/><stop offset="1" stopColor="#1749ec"/></linearGradient>
            <path id="cloud" d="M0 40Q0 21 22 22C30 -10 76 -8 82 20Q106 17 110 40Z"/>
          </defs>
          <g fill="white" opacity=".74">
            <use href="#cloud" x="75" y="42"/>
            <use href="#cloud" transform="translate(446 124) scale(1.25)"/>
            <use href="#cloud" transform="translate(220 154) scale(.64)"/>
          </g>
          <path className="trail" d="M0 207C170 200 200 81 142 108S215 244 347 116" fill="none" stroke="#457bf4" strokeWidth="2" strokeDasharray="7 7"/>
          <g className="plane">
            <path fill="#133ab1" d="M344 108L351 163 483 24Z"/>
            <path fill="#90bbff" d="M351 163L371 119 483 24Z"/>
            <path fill="url(#wing)" d="M271 85L483 24 344 108Z"/>
            <path fill="#285bef" d="M358 117L483 24 417 171Z"/>
            <path fill="#477aff" d="M358 117L483 24 417 143Z"/>
          </g>
          <path fill="#497bfb" d="M240 30l3 10 10 3-10 3-3 10-3-10-10-3 10-3zm83 139 3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/>
        </svg>
        <PageTitle>Find your <em>next job.</em></PageTitle>
        <p>Search open roles by keyword, location or job type.</p>
        <form className="panel job-search" ref={form} onChange={search} onSubmit={search}>
          <label><Icon path="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6"/>
            <input type="search" aria-label="Keyword" name="q" placeholder="Job title or skill" maxLength={120} defaultValue={params.get('q') ?? ''}/></label>
          <label><Icon path="M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z"/>
            <input aria-label="Location" name="location" placeholder="City or region" maxLength={120} defaultValue={params.get('location') ?? ''}/></label>
          <label><Icon path="M3 7h18v14H3zM8 7V4h8v3M3 12q9 4 18 0M12 13v3"/>
            <select aria-label="Employment type" name="employmentType" defaultValue={params.get('employmentType') ?? ''}>
              <option value="">All job types</option>
              <EmploymentOptions />
            </select>
          </label>
          <button type="submit">Search jobs <Icon path="M4 12h16m-7-7 7 7-7 7"/></button>
        </form>
        <div className="quick"><span>Popular searches</span>
          {['Java', 'React', 'Python', 'Designer'].map(q =>
            <Link key={q} to={'?q=' + q} aria-current={params.get('q') === q ? 'true' : undefined}>{q}</Link>)}
        </div>
      </section>
      <div className="results-head">
        <h2 aria-live="polite">{active.length ? 'Search results' : 'Latest jobs'}</h2>
        <div className="view-switch" role="group" aria-label="Results layout">
          <button aria-pressed={!grid} onClick={() => setGrid(false)}><Icon path="M3 5h18M3 12h18M3 19h18"/>List</button>
          <button aria-pressed={grid} onClick={() => setGrid(true)}><Icon path="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>Grid</button>
        </div>
      </div>
      {active.length > 0 && <div className="filter-tags">
        {active.map(key => {
          const value = params.get(key);
          const label = key === 'employmentType' ? employmentTypes[value] || value : value;
          const next = new URLSearchParams(params);
          next.delete(key);
          next.delete('page');
          return <button key={key} aria-label={'Remove ' + key + ' filter: ' + label} onClick={() => setParams(next)}>{label} <span aria-hidden="true">×</span></button>;
        })}
        <Link to="/jobs">Clear filters</Link>
      </div>}
      {error && <p role="alert">Jobs could not be loaded. Check the search filters and try again.</p>}
      {!data && !error && <p role="status">Loading jobs…</p>}
      {data && (data.jobs.length === 0 ? <div className="empty-results">
        <svg aria-hidden="true" width="104" height="84" viewBox="0 0 104 84">
          <ellipse cx="50" cy="74" rx="42" ry="4" fill="#e4edff"/>
          <path fill="#4075ee" d="M14 65V24q0-6 6-6h20l9 9h31v38Z"/>
          <g transform="rotate(-10 50 44)">
            <rect x="28" y="11" width="46" height="50" rx="5" fill="white" stroke="#97b6fc"/>
            <path stroke="#a2bfff" strokeWidth="3" d="M36 21h18M36 29h30M36 37h30"/>
          </g>
          <path fill="#9ec3ff" d="M14 69l7-30h66l-7 30Z"/>
          <g stroke="#1748cf" strokeWidth="5"><path d="M77 61l13 13"/><circle cx="68" cy="52" r="14" fill="#ebf5ff"/></g>
        </svg>
        <h3>{params.size ? 'No matching jobs' : 'No open jobs yet'}</h3>
        <p>{params.size ? 'Try a different keyword or a broader location.' : 'New listings will appear here as employers publish them.'}</p>
      </div> : (
        <ul className={grid ? 'job-list cards' : 'job-list'}>
          {data.jobs.map(job => (
            <li className="panel listing" key={job.id}>
              <span className="company-initial" aria-hidden="true">{Array.from(job.company || "")[0]?.toUpperCase()}</span>
              <h2><Link to={'/jobs/' + job.id} state={{ search: params.toString() }}>{job.title}</Link></h2>
              <p className="job-meta"><strong>{job.company}</strong><span>{job.location}</span><span className="badge">{employmentTypes[job.employmentType]}</span>{job.compensation && <span className="pay">{job.compensation}</span>}</p>
              <button className="preview" aria-label={'Preview ' + job.title} onClick={() => {
                setPreview(job.id);
                dialog.current.showModal();
              }}>Preview</button>
            </li>
          ))}
        </ul>
      ))}
      <dialog ref={dialog} aria-label="Job preview" onClose={() => setPreview(null)}>
        <form method="dialog"><button>Close</button></form>
        {preview && <Preview id={preview} search={params.toString()} />}
      </dialog>
      {data && (page > 0 || data.hasNext) && (
        <nav className="job-actions" aria-label="Search results pages">
          <button type="button" disabled={page <= 0} onClick={() => goToPage(page - 1)}>Previous</button>
          <button type="button" disabled={!data.hasNext} onClick={() => goToPage(page + 1)}>Next</button>
        </nav>
      )}
    </>
  );
}

function Preview({id,search}) {
  const {data:job,error} = useJobs('/api/jobs/' + encodeURIComponent(id));
  if (error) return <p role="alert">Could not load this job.</p>;
  if (!job) return <p role="status">Loading job…</p>;
  return <>
    <h2>{job.title}</h2>
    <p>{job.company} · {job.location} · {employmentTypes[job.employmentType]}</p>
    {job.compensation && <span className="pay">{job.compensation}</span>}
    <p className="job-description">{job.description}</p>
    <Link className="button" to={'/jobs/'+id} state={{search}}>View full job</Link>
  </>;
}

export function JobDetails({ session, sessionLoading }) {
  const { id } = useParams();
  const { state } = useLocation();
  const { data: job, error } = useJobs('/api/jobs/' + encodeURIComponent(id));
  return (
    <>
      <p><Link to={{ pathname: '/jobs', search: state?.search ?? '' }}>Back to jobs</Link></p>
      {error && <p role="alert">{error.status === 404 ? 'This job is no longer open.' : 'The job could not be loaded.'}</p>}
      {!job && !error && <p role="status">Loading job…</p>}
      {job && (
        <article className="panel">
          <PageTitle>{job.title}</PageTitle>
          <p className="job-meta"><strong>{job.company}</strong><span>{job.location}</span><span className="badge">{employmentTypes[job.employmentType]}</span>{job.compensation && <span className="pay">{job.compensation}</span>}</p>
          <h2>Job description</h2>
          <p className="job-description">{job.description}</p>
        </article>
      )}
      {job && session?.role === 'JOB_SEEKER' && <ApplyForm key={job.id} jobId={job.id} />}
      {job && !session && !sessionLoading && (
        <p><Link to="/job-seeker/login" state={{ returnTo: '/jobs/' + job.id }}>Sign in to apply</Link></p>
      )}
    </>
  );
}





