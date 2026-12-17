# HIMS — Hospital Information Management System

A responsive HIMS assignment application using Next.js, Express, TypeScript, Tailwind CSS and PostgreSQL. The current phase provides account creation, login/logout and a protected Admin/Reception workspace. Hospital workflow modules are planned for later phases.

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

## Useful commands

Run these from the repository root:

```sh
docker compose ps
docker compose logs -f api web
docker compose exec api npm test
docker compose exec api npm run test:integration
docker compose exec api npm run typecheck --workspace=@hims/api
docker compose exec web npm run typecheck --workspace=@hims/web
docker compose run --rm api npm run build
```

The integration test uses a temporary isolated schema. The Compose stack remains a development setup; a production deployment is not configured.

Stop the services with docker compose stop, resume with docker compose up -d, or remove containers/network with docker compose down. Do not add --volumes / -v to down if you want to retain database records.

## Project structure

```text
apps/web/             Next.js frontend
apps/api/             Express API, tests and migration runner
database/migrations/  PostgreSQL schema
compose.yaml          Local development services
Dockerfile.dev        Node development image
.env.example          Single database password template
```

## API endpoints

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | /api/health | Public; checks database connectivity |
| POST | /api/auth/register | Public; creates an account and signs in |
| POST | /api/auth/login | Public; signs in |
| POST | /api/auth/logout | Signs out and revokes the session |
| GET | /api/auth/me | Authenticated user |
| GET | /api/auth/roles | Admin only |

Passwords are hashed with scrypt. Sessions use HttpOnly cookies, and the API enforces role permissions. Registration/login are rate limited and state-changing requests must match APP_ORIGIN.

## Troubleshooting and notes

- Use localhost in the browser to match the default APP_ORIGIN.
- After changing dependency manifests or Docker configuration, rebuild with docker compose up --build -d.
- If source edits are not detected, run docker compose restart api web.
- Keep the existing database password when updating an installation; changing .env does not change the password already stored in PostgreSQL.
- Previous account credentials, if retained locally during configuration migration, are in the ignored .env.previous-accounts file. The application does not read it.
- Container build and integration verification of the registration update remain pending.

Project planning and requirements are maintained in [plan.md](plan.md).
Use fictional data only. Never commit .env or share database credentials. The connected hospital workflow and production deployment remain in later phases.
