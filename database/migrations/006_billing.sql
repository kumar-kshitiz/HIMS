CREATE SEQUENCE bill_number_seq START 100001;
CREATE TABLE bills (
 id uuid PRIMARY KEY, number text NOT NULL UNIQUE DEFAULT ('BILL-' || nextval('bill_number_seq')),
 patient_id uuid NOT NULL REFERENCES patients(id), admission_id uuid UNIQUE REFERENCES admissions(id),
 request_hash text NOT NULL, created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
ALTER SEQUENCE bill_number_seq OWNED BY bills.number;
CREATE TABLE bill_items (
 id uuid PRIMARY KEY, bill_id uuid NOT NULL REFERENCES bills(id),
 category text NOT NULL CHECK(category IN ('CONSULTATION','ROOM','MEDICINE','LAB','OTHER')),
 description varchar(200) NOT NULL CHECK(length(trim(description))>0),
 quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 9999),
 unit_minor bigint NOT NULL CHECK(unit_minor BETWEEN 1 AND 99999999),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX bill_items_bill ON bill_items(bill_id);
CREATE TABLE payments (
 id uuid PRIMARY KEY, bill_id uuid NOT NULL REFERENCES bills(id), amount_minor bigint NOT NULL CHECK(amount_minor>0),
 mode text NOT NULL CHECK(mode IN ('CASH','CARD','UPI','BANK_TRANSFER')),
 reference varchar(150) NOT NULL DEFAULT '', recorded_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_bill ON payments(bill_id);
CREATE INDEX bills_patient ON bills(patient_id,created_at DESC);
CREATE VIEW bill_balances AS
 SELECT b.*,t.total_minor,p.paid_minor,t.total_minor-p.paid_minor AS balance_minor,
 CASE WHEN p.paid_minor=t.total_minor THEN 'PAID' WHEN p.paid_minor>0 THEN 'PARTIAL' ELSE 'UNPAID' END AS status
 FROM bills b
 CROSS JOIN LATERAL (SELECT coalesce(sum(i.quantity::bigint*i.unit_minor),0)::bigint AS total_minor FROM bill_items i WHERE i.bill_id=b.id) t
 CROSS JOIN LATERAL (SELECT coalesce(sum(x.amount_minor),0)::bigint AS paid_minor FROM payments x WHERE x.bill_id=b.id) p;
