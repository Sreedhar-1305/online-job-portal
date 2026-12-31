create table portal_profiles (
    owner_email varchar(254) primary key,
    name varchar(120) not null,
    details varchar(2000) not null
);
