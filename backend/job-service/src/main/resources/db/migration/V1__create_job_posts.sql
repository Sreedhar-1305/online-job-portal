create table job_posts (
    id varchar(36) primary key,
    owner_email varchar(254) not null,
    title varchar(120) not null,
    company varchar(120) not null,
    location varchar(120) not null,
    employment_type varchar(16) not null,
    description varchar(6000) not null,
    status varchar(12) not null check (status in ('DRAFT', 'PUBLISHED', 'CLOSED')),
    created_at timestamp(6) not null default current_timestamp(6),
    published_at timestamp(6) null
);

create index job_posts_public_idx on job_posts (status, published_at, id);
create index job_posts_owner_idx on job_posts (owner_email, created_at);
