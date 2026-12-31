create table portal_accounts (
    email varchar(254) primary key,
    password_hash varchar(100) not null,
    role varchar(16) not null check (role in ('JOB_SEEKER', 'EMPLOYER', 'ADMIN'))
);
