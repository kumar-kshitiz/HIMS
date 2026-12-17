# HIMS — Hospital Information Management System

**Live Demo:** [https://himsweb-production.up.railway.app](https://himsweb-production.up.railway.app)

A responsive HIMS assignment application using Next.js, Express, TypeScript, Tailwind CSS and PostgreSQL. The application currently provides account creation, login/logout, Admin/Reception access and patient registration, search, profiles and updates. Doctor profiles, availability and appointment booking/status tracking are also available. Consultation notes and prescriptions are linked to appointments. Admissions and bed allocation are available. Itemized bills and manual payments are available. Discharge summaries, settled-bill checks and bed release are available.

## Start with Docker

Install Git and Docker with Docker Compose. Docker must be running with Linux-container support. No host Node.js, npm or node_modules is required.

### 1. Get the project

```sh
git clone <repository-url> HIMS
cd HIMS
```

Replace <repository-url> with this repository's URL. If already cloned, open a terminal in its root directory.

### 2. Set one database password

Copy .env.example to .env using your editor/file manager, or run:

Linux/macOS:

```sh
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

In .env, replace the placeholder:

```dotenv
POSTGRES_PASSWORD=your-database-password
```

This password is used only by PostgreSQL. It is not an application login password. No connection URL or encoded duplicate is needed. Keep an existing .env when updating an installation.

### 3. Run

```sh
docker compose up --build -d
```

Open [http://localhost:3000](http://localhost:3000) and select **Create an account**. Enter your name, email and a password of at least 8 characters. Registration signs you in; later you can log in with the same details.

- On an empty installation, the first registered account becomes Admin.
- Later accounts become Reception. Users cannot choose an Admin role.
- If accounts already exist, they are preserved; new registrations become Reception.
- No accounts or demo records are automatically seeded.

For a fresh deployment, create the initial Admin account before making the app publicly accessible. For assignment review, create reviewer accounts through the interface and provide their credentials with the submission.

PostgreSQL starts first. The API applies database migrations, then starts; the frontend waits for the API. Records persist in the hims_postgres_data Docker volume. Database migrations create tables, not demo accounts.

## Patient records

Open **Patients** after signing in. Admin and Reception can:

- Register a patient with full name, date of birth, gender, phone, address and emergency contact.
- Receive an automatically generated unique UHID.
- Search by UHID, partial name or phone number, with paginated results.
- View and edit patient details while preserving the UHID.

The profile shows linked appointment history with access to consultation records. Admission history links to inpatient records. Billing history links to bills and outstanding balances. Discharge summaries are linked from patient history. No patient records are automatically seeded.

The patient schema is applied by the migration runner when the API starts. Rebuild/restart the stack after pulling a new migration; existing accounts and records are preserved.

## Doctors and appointments

Admin can create/edit doctor profiles (name, department, speciality) and add dated 30-minute availability slots in **Doctors**. Reception can view profiles and availability. Slots start on the hour or half-hour; dates and times represent the hospital's local clock, without timezone conversion. Past dates cannot be added or booked.

In **Appointments**, find a patient by UHID/name/phone, select a doctor, date and available slot, then book. The department is copied from the doctor when booked. Filter the list by doctor/date/status, or open a patient's linked appointment history. A database unique index prevents concurrent double booking; cancelling frees the slot.

Statuses move from Booked to Confirmed or Checked-in, then Completed. Active appointments can be cancelled. Completed and Cancelled appointments are final. Confirmation is requested before changing a status. Doctor accounts remain optional and are not implemented.

## Consultations

Open **Consultation** from an appointment card in Appointments or patient history. The Doctors page links to each doctor's assigned appointments.

Check in the patient first. Admin can record symptoms, diagnosis, consultation notes, advice and an optional prescription. Each medicine includes its name, dosage, frequency, duration and optional instructions. Reception can read the record but cannot edit clinical details. The appointment supplies the patient, doctor and department; these cannot be reassigned through the consultation form.

Use **Save consultation** to continue editing, or **Save and complete appointment** to save and finish the visit together. Completed records are read-only. Appointments require a saved consultation before completion and cannot be cancelled once clinical details are recorded. Existing completed appointments are preserved. Concurrent edits return a conflict instead of overwriting another saved version.

## Admissions and beds

In **Beds**, Admin creates wards, rooms within wards, and beds within rooms. Names are unique within their parent (ward names across the hospital). New beds are Available. Admin can move unoccupied beds between Available, Cleaning and Maintenance; Occupied is set by admission and cannot be manually cleared. Reception can view availability.

In **Admissions**, Admin or Reception searches for a patient, selects the admitting doctor and available ward/room/bed, and records the reason for admission. The admission time is recorded automatically and displayed in UTC. Saving creates the admission and marks the bed Occupied in one database transaction. A patient can have only one active admission, and a bed can have only one active occupant, including concurrent requests.

The list defaults to current inpatients, with patient name/UHID search and status filters. Admission details are also linked from patient history. Admission bills are linked from the detail page. Discharge and bed release are available from the admission detail page.

## Billing and payments

Create an outpatient bill from a patient profile, or create the admission bill from its admission detail page. Each admission has one bill; subsequent charges are added to that bill. Admin and Reception can manage billing and record payments.

Bills contain consultation, room, medicine, lab or other charges with description, whole-number quantity and unit price. Editable sample rates in INR are consultation 500, room/day 1,500, medicine 100, lab 300 and other 100. These are fictional entry suggestions, not seeded transactions or automatically incurred charges. Room days and all other quantities are entered manually.

Totals are calculated on the server using integer paise. Saved charges cannot be edited or deleted; additional charges can be appended. Payments record amounts already received via Cash, Card, UPI or Bank transfer, with an optional receipt reference. There is no payment gateway, tax/discount engine or refund workflow. Bill status is derived as Unpaid, Partial or Paid with the remaining balance. Payment row locking prevents concurrent overpayment, and request IDs prevent the same payment retry being recorded twice. On an uncertain response, reload the bill and check payment history before entering another payment.

Billing supports patient/UHID/bill-number search and payment-status filters. Patient and admission pages link to the corresponding bills. Discharge requires the linked admission bill to be fully paid and reviewed.

## Discharge

Open an admission and select **Prepare / complete discharge**. Admin prepares the final diagnosis, clinical/treatment summary, discharge advice and follow-up plan. All four fields are required; explicitly record when no follow-up is needed. Saved summaries can be edited while the admission is active. Reception can review the summary and complete discharge, but cannot change clinical content.

Review the saved summary and the itemized admission bill. A bill must exist and have zero outstanding balance. Discharge is blocked for missing summaries, missing bills or unpaid balances, with no Admin override. Only the linked admission bill is checked; unrelated outpatient bills remain separate.

Completing discharge records the current discharge date/time, marks the admission Discharged and releases its bed to Available in one transaction. The final summary and bill are then read-only. Bed Cleaning/Maintenance can be set separately by Admin before reuse when appropriate. Changed summaries/bills must be reviewed again, and retrying a completed discharge does not release a subsequently reallocated bed.

Patient history links to discharge summaries, and the admissions list can be filtered to Discharged. Timestamps are displayed in UTC.

## Dashboard and reports

**Overview** shows total patients, today's non-cancelled appointments, occupied/available beds, active admissions and pending dues. The day is defined in UTC and displayed on the page. Counts update on page load/refresh; each card links to its records. The appointments link includes all statuses for that date, while the dashboard count excludes cancellations.

**Reports** lists only bills with a positive balance, sorted by highest outstanding amount. Search by patient name, UHID or bill number and filter Unpaid/Partial status. The outstanding total covers all matching pages, not just the visible rows. Open a bill to review charges or record payment. Admin and Reception can access both pages.

## Useful commands

Run these from the repository root:

```sh
docker compose ps
docker compose logs -f api web
docker compose run --rm api npm run build
```

The build command compiles both applications. The Compose stack remains a development setup; a production deployment is not configured.

Stop the services with docker compose stop, resume with docker compose up -d, or remove containers/network with docker compose down. Do not add --volumes / -v to down if you want to retain database records.

## Manual workflow verification

Before submission, verify account creation/login, role restrictions and patient registration/search/editing in the browser. Refresh the page to confirm records persist and the UHID remains unchanged. Also create a doctor and slot as Admin, book as Reception, verify the slot cannot be double booked, update status, and check patient history after refreshing. For a checked-in visit, save clinical details as Admin, refresh to confirm persistence, then save and complete. Confirm Reception has read-only access and completed details cannot be edited. Create a ward/room/bed, admit a fictional patient, and confirm the bed becomes occupied and the admission appears in patient history. Check that occupied/unavailable beds and a second active admission for the same patient are rejected. Create an itemized bill, record a partial payment, refresh and verify the balance, then settle it. Check that overpayments are rejected and the bill appears in patient/admission history. Prepare a discharge summary, verify an unpaid bill blocks completion, settle the admission bill, then discharge and confirm the bed is available and the summary remains accessible from patient history. Compare Overview counts with the corresponding lists, check the report search/status filters, and review the workflow on desktop and mobile. Include the completed end-to-end hospital workflow in the assignment walkthrough.

## Project structure

```text
apps/web/             Next.js frontend
apps/api/             Express API and migration runner
database/migrations/  PostgreSQL schema
compose.yaml          Local development services
Dockerfile.dev        Node development image
.env.example          Single database password template
```

## API endpoints

| Method | Endpoint | Access |
| --- | --- | --- |
| GET / POST | /api/wards | Admin/Reception read; Admin create with name |
| GET / POST | /api/rooms | Admin/Reception read; Admin create with wardId and name |
| GET / POST | /api/beds | Admin/Reception read (optional wardId/status); Admin create with roomId and name |
| PATCH | /api/beds/:id/status | Admin; Available, Cleaning or Maintenance for unoccupied beds |
| POST | /api/admissions | Admin/Reception; patientId, doctorId, bedId and reason |
| GET | /api/admissions?search=...&status=...&patientId=...&page=1 | Admin/Reception; optional filters and pagination |
| GET | /api/admissions/:id | Admin/Reception; admission details |
| GET | /api/bills?patientId=...&admissionId=...&status=...&search=...&page=1 | Admin/Reception; optional filters |
| POST | /api/bills | Admin/Reception; requestId, patientId, admissionId (or null), items |
| GET | /api/bills/:id | Admin/Reception; items, totals and payments |
| POST | /api/bills/:id/items | Admin/Reception; items and expectedTotalMinor |
| POST | /api/bills/:id/payments | Admin/Reception; requestId, amount, mode, reference |
| GET | /api/admissions/:id/discharge | Admin/Reception; summary and final-bill status |
| PUT | /api/admissions/:id/discharge | Admin; diagnosis, summary, advice, followUp and version |
| POST | /api/admissions/:id/discharge/complete | Admin/Reception; version, billId and expectedTotalMinor |
| GET | /api/dashboard | Admin/Reception; live hospital counts and pending dues |
| GET | /api/reports/dues?search=...&status=...&page=1 | Admin/Reception; outstanding bills and filtered totals |
| GET | /api/health | Public; checks database connectivity |
| POST | /api/auth/register | Public; creates an account and signs in |
| POST | /api/auth/login | Public; signs in |
| POST | /api/auth/logout | Signs out and revokes the session |
| GET | /api/auth/me | Authenticated user |
| GET | /api/auth/roles | Admin only |
| GET | /api/patients?search=...&page=1 | Admin/Reception; search and pagination |
| POST | /api/patients | Admin/Reception; register patient |
| GET | /api/patients/:id | Admin/Reception; patient profile |
| PATCH | /api/patients/:id | Admin/Reception; update patient |
| GET | /api/doctors | Admin/Reception; doctor directory |
| POST / PATCH | /api/doctors / /api/doctors/:id | Admin; create/update profile |
| POST | /api/doctors/:id/slots | Admin; add availability with date and time |
| GET | /api/slots?doctorId=...&date=YYYY-MM-DD | Admin/Reception; availability |
| POST | /api/appointments | Admin/Reception; book with patientId and slotId |
| GET | /api/appointments?doctorId=...&patientId=...&date=...&status=...&page=1 | Admin/Reception; optional filters and pagination |
| PATCH | /api/appointments/:id/status | Admin/Reception; change status |
| GET | /api/appointments/:id/consultation | Admin/Reception; appointment and clinical record |
| PUT | /api/appointments/:id/consultation | Admin; save clinical record and optionally complete visit |

Bill item fields are category, description, quantity (integer) and unitPrice (decimal string). Payment amount is also a decimal string with at most two decimal places. requestId is a fresh UUID retained for retries of the same request. Responses return money as integer-paise strings (totalMinor, paidMinor, balanceMinor).

Passwords are hashed with scrypt. Sessions use HttpOnly cookies, and the API enforces role permissions. Registration/login are rate limited and state-changing requests must match APP_ORIGIN.

## Troubleshooting and notes

- Use localhost in the browser to match the default APP_ORIGIN.
- After changing dependency manifests or Docker configuration, rebuild with docker compose up --build -d.
- If source edits are not detected, run docker compose restart api web.
- Keep the existing database password when updating an installation; changing .env does not change the password already stored in PostgreSQL.
- Previous account credentials, if retained locally during configuration migration, are in the ignored .env.previous-accounts file. The application does not read it.

Project planning and requirements are maintained in [plan.md](plan.md).
Use fictional data only. Never commit .env or share database credentials. The core hospital workflow is implemented. Production deployment and submission are the remaining phase.
