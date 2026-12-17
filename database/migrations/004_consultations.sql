CREATE TABLE consultations (
  appointment_id uuid PRIMARY KEY REFERENCES appointments(id),
  symptoms varchar(3000) NOT NULL CHECK (length(trim(symptoms)) > 0),
  diagnosis varchar(3000) NOT NULL CHECK (length(trim(diagnosis)) > 0),
  notes varchar(5000) NOT NULL DEFAULT '',
  advice varchar(3000) NOT NULL DEFAULT '',
  prescriptions jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(prescriptions) = 'array' AND jsonb_array_length(prescriptions) <= 20),
  recorded_by uuid NOT NULL REFERENCES users(id),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
