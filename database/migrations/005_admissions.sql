CREATE TABLE wards (
 id uuid PRIMARY KEY, name varchar(100) NOT NULL CHECK(length(trim(name))>0)
);
CREATE UNIQUE INDEX wards_name ON wards(lower(name));
CREATE TABLE rooms (
 id uuid PRIMARY KEY, ward_id uuid NOT NULL REFERENCES wards(id), name varchar(100) NOT NULL CHECK(length(trim(name))>0)
);
CREATE UNIQUE INDEX rooms_name ON rooms(ward_id,lower(name));
CREATE TABLE beds (
 id uuid PRIMARY KEY, room_id uuid NOT NULL REFERENCES rooms(id), name varchar(100) NOT NULL CHECK(length(trim(name))>0),
 status text NOT NULL DEFAULT 'AVAILABLE' CHECK(status IN ('AVAILABLE','OCCUPIED','CLEANING','MAINTENANCE'))
);
CREATE UNIQUE INDEX beds_name ON beds(room_id,lower(name));
CREATE TABLE admissions (
 id uuid PRIMARY KEY, patient_id uuid NOT NULL REFERENCES patients(id), doctor_id uuid NOT NULL REFERENCES doctors(id),
 bed_id uuid NOT NULL REFERENCES beds(id), reason varchar(3000) NOT NULL CHECK(length(trim(reason))>0),
 admitted_at timestamptz NOT NULL DEFAULT now(), status text NOT NULL DEFAULT 'ADMITTED' CHECK(status IN ('ADMITTED','DISCHARGED')),
 created_by uuid NOT NULL REFERENCES users(id)
);
CREATE UNIQUE INDEX admissions_active_patient ON admissions(patient_id) WHERE status='ADMITTED';
CREATE UNIQUE INDEX admissions_active_bed ON admissions(bed_id) WHERE status='ADMITTED';
CREATE INDEX admissions_date ON admissions(admitted_at DESC,id);
