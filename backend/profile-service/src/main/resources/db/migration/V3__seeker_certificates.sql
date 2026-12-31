create table seeker_certificates (
  id varchar(36) primary key,
  owner_email varchar(254) not null,
  file_name varchar(200) not null,
  uploaded_at timestamp default current_timestamp not null
);
create index seeker_certificates_owner on seeker_certificates(owner_email, uploaded_at);
