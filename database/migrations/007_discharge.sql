CREATE TABLE discharge_summaries (
 admission_id uuid PRIMARY KEY REFERENCES admissions(id),
 diagnosis varchar(3000) NOT NULL CHECK(length(trim(diagnosis))>0),
 summary varchar(5000) NOT NULL CHECK(length(trim(summary))>0),
 advice varchar(3000) NOT NULL CHECK(length(trim(advice))>0),
 follow_up varchar(2000) NOT NULL CHECK(length(trim(follow_up))>0),
 version integer NOT NULL DEFAULT 1 CHECK(version>0),
 prepared_by uuid NOT NULL REFERENCES users(id), updated_at timestamptz NOT NULL DEFAULT now(),
 discharged_at timestamptz, discharged_by uuid REFERENCES users(id), final_bill_id uuid REFERENCES bills(id),
 CHECK ((discharged_at IS NULL AND discharged_by IS NULL AND final_bill_id IS NULL) OR
        (discharged_at IS NOT NULL AND discharged_by IS NOT NULL AND final_bill_id IS NOT NULL))
);
