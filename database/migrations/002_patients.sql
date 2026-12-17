CREATE SEQUENCE patient_uhid_seq START WITH 100001;

CREATE TABLE patients (
  id uuid PRIMARY KEY,
  uhid text NOT NULL UNIQUE DEFAULT ('HIMS-' || nextval('patient_uhid_seq')::text),
  full_name varchar(150) NOT NULL CHECK (length(btrim(full_name)) >= 2),
  date_of_birth date NOT NULL CHECK (date_of_birth >= DATE '0001-01-01' AND date_of_birth <= CURRENT_DATE),
  gender varchar(10) NOT NULL CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
  phone varchar(16) NOT NULL CHECK (phone ~ '^[+]?[0-9]{7,15}$'),
  address varchar(500) NOT NULL CHECK (length(btrim(address)) >= 5),
  emergency_contact_name varchar(150) NOT NULL CHECK (length(btrim(emergency_contact_name)) >= 2),
  emergency_contact_phone varchar(16) NOT NULL CHECK (emergency_contact_phone ~ '^[+]?[0-9]{7,15}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER SEQUENCE patient_uhid_seq OWNED BY patients.uhid;
CREATE INDEX patients_created_idx ON patients(created_at DESC, id DESC);
