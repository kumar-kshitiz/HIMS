CREATE TABLE doctors (
 id uuid PRIMARY KEY, name varchar(150) NOT NULL, department varchar(100) NOT NULL, speciality varchar(100) NOT NULL
);
CREATE TABLE doctor_slots (
 id uuid PRIMARY KEY, doctor_id uuid NOT NULL REFERENCES doctors(id), date date NOT NULL,
 time time NOT NULL CHECK (extract(second FROM time)=0 AND extract(minute FROM time)::int % 30=0),
 UNIQUE(doctor_id,date,time)
);
CREATE TABLE appointments (
 id uuid PRIMARY KEY, patient_id uuid NOT NULL REFERENCES patients(id), slot_id uuid NOT NULL REFERENCES doctor_slots(id),
 department varchar(100) NOT NULL,
 status text NOT NULL DEFAULT 'BOOKED' CHECK(status IN ('BOOKED','CONFIRMED','CHECKED_IN','COMPLETED','CANCELLED')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX appointments_active_slot ON appointments(slot_id) WHERE status <> 'CANCELLED';
CREATE INDEX appointments_patient ON appointments(patient_id,created_at DESC);
CREATE INDEX doctor_slots_date ON doctor_slots(date,time);
