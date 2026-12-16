## 1.responsive workflow: 

registration -> appointment -> consultation -> admission -> bed allocation -> billing/payment -> discharge -> bed release. Persist all core records and ultimately make the application publicly testable.


## 2. Technology decisions

| Area | Decision |
| --- | --- |
| Frontend | Next.js |
| Backend | Node.js + Express.js, separate API application |
| Language | TypeScript for frontend and backend |
| Styling | Tailwind CSS |
| Database | PostgreSQL |
| Docker |


## 3. MVP scope

| Assignment module | Required behavior |
| --- | --- |
| A. Authentication | Login/logout, password hashing, Admin and Reception, protected private APIs/routes, backend permissions |
| B. Patients | Create/view/search/update; unique UHID, name, age or DOB, gender, phone, address, emergency contact; connected history |
| C. Appointments | Patient, doctor, department, date/time; five statuses; prevent duplicate doctor-slot booking |
| D. Doctors/consultations | Profiles, department/speciality, availability, assigned appointments, notes, symptoms/diagnosis, advice, prescription |
| E. IPD/beds | Admission details, wards/rooms/beds, four bed statuses, safe allocation, inpatient list/status |
| F. Billing/payments | Itemised charges, sample rates, accurate totals, payment amount/mode/status, outstanding balance |
| G. Discharge | Clinical summary and follow-up, final bill, block unpaid discharge, complete admission and release bed |
| H. Dashboard/reports | Total patients, today's appointments, occupied/available beds, active admissions, pending dues; searchable/filterable list |
| Cross-cutting UX | Responsive desktop/tablet/mobile; readable contrast, labels, feedback, loading/empty states, search/status badges, confirmations |
| Security/reliability | Client/server validation, appropriate HTTP errors, backend authorization, safe secrets, consistent errors, database integrity |
| Submission | Repository/history, live URLs, demo logins, README, schema/migrations, seeds, API docs, walkthrough |