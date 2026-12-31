import React from 'react';
import { Dashboard } from '../../components/Dashboard.jsx';
import { ProfileForm } from '../../profiles/ProfileForm.jsx';
import { EmployerJobs } from '../../jobs/EmployerJobs.jsx';

export function EmployerPortal() {
  return (
    <Dashboard title="Employer Portal" sections={{company:"Company profile", posts:"Job posts"}}>
      <section id="company" className="panel">
        <h2>Company profile</h2>
        <ProfileForm endpoint="/api/employer/company" nameLabel="Company name" detailsLabel="Company description" />
      </section>
      <EmployerJobs />
    </Dashboard>
  );
}


