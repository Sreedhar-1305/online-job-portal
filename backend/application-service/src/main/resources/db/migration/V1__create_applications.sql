create table resumes (
    id varchar(36) primary key,
    owner_email varchar(254) not null,
    file_name varchar(200) not null,
    uploaded_at timestamp(6) not null default current_timestamp(6)
);

create table job_applications (
    id varchar(36) primary key,
    job_id varchar(36) not null,
    job_title varchar(120),
    applicant_email varchar(254) not null,
    resume_id varchar(36) not null,
    status varchar(24) not null check (status in (
        'PENDING', 'JOB_UNAVAILABLE', 'SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'REJECTED', 'HIRED'
    )),
    created_at timestamp(6) not null default current_timestamp(6),
    last_checked_at timestamp(6) not null default current_timestamp(6),
    unique (job_id, applicant_email),
    foreign key (resume_id) references resumes(id)
);

create index resumes_owner_idx on resumes (owner_email, uploaded_at);
create index applications_applicant_idx on job_applications (applicant_email, created_at);
create index applications_job_idx on job_applications (job_id, created_at);
create index applications_pending_idx on job_applications (status, last_checked_at);
