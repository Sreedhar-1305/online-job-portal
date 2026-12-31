create table job_admissions (
    job_id varchar(36) not null,
    submission_id varchar(36) not null,
    accepted boolean not null,
    job_title varchar(120) not null,
    primary key (job_id, submission_id),
    foreign key (job_id) references job_posts(id)
);
