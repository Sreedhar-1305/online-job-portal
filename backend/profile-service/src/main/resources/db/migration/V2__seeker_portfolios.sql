create table seeker_portfolios (
  owner_email varchar(254) primary key,
  education text not null,
  experience text not null,
  skills text not null,
  certifications text not null,
  awards text not null,
  picture text not null
);
