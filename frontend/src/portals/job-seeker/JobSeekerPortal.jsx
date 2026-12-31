import { ResumeTools } from '../../applications/ResumeTools.jsx';
import React from 'react';
import { Dashboard } from '../../components/Dashboard.jsx';
import { ProfileForm } from '../../profiles/ProfileForm.jsx';
import { ApplicationHistory, ResumeLibrary } from '../../applications/JobSeekerApplications.jsx';

export function JobSeekerPortal() {
  return (
    <Dashboard title="Job Seeker Portal" sections={{profile:"Profile", resumes:"Résumés", applications:"Applications", tools:"Studio"}}>
      <section id="profile" className="seeker-profile">
        <h2>My profile</h2>
        <ProfileForm endpoint="/api/me/profile" nameLabel="Display name" detailsLabel="Professional summary" />
      </section>
      <ResumeLibrary />
      <ApplicationHistory />
      <ResumeTools />
    </Dashboard>
  );
}



