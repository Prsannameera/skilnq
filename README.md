# SkilnQ website and learning platform

This repository contains the public SkilnQ site, student and mentor dashboards, and an internal sales workspace. The frontend is React, TypeScript, Vite, Framer Motion, GSAP and CSS. The API is Node.js, Express and TypeScript. Data is stored in MySQL using `mysql2`. Sales alerts use Socket.IO. Account passwords are hashed with bcrypt, and login uses an HTTP-only cookie backed by a database session.

## Architecture

```mermaid
flowchart LR
    subgraph FE["Frontend · React, TypeScript, Vite"]
        Public["Public site and enquiry form"]
        Account["Sign-in, registration and password reset"]
        Learning["Student and mentor dashboards"]
        Staff["Sales and admin workspaces"]
        Client["Browser HTTP client · src/api.ts"]
        Public --> Client
        Account --> Client
        Learning --> Client
        Staff --> Client
    end

    subgraph BE["Backend · Node.js, Express, TypeScript"]
        API["REST routes · validation, session and role checks"]
        Auth["Authentication and account management"]
        Courses["Learning routes"]
        CRM["Enquiry, sales and admin routes"]
        Socket["Socket.IO · database-backed session check"]
        Worker["Follow-up reminder worker · every minute"]
        Pool["mysql2 connection pool · server/db.ts"]
        API --> Auth
        API --> Courses
        API --> CRM
        Auth --> Pool
        Courses --> Pool
        CRM --> Pool
        Socket --> Pool
        Worker --> Pool
        CRM -->|"Alerts after commit"| Socket
        Worker -->|"Reminders after commit"| Socket
    end

    Client <-->|"Same-origin /api requests and responses"| API
    Staff <-->|"/socket.io connection and live updates"| Socket
    Pool <-->|"SQL reads, writes and transactions"| DB[("MySQL · server/schema.sql")]
    Account <-->|"Google Identity Services"| Google["Google"]
    Auth <-->|"Google OAuth and ID token verification"| Google
    Auth -->|"Password reset email via Nodemailer"| SMTP["SMTP provider"]
    Learning -->|"Embedded recording playback"| YouTube["YouTube"]
    Learning -->|"Open scheduled meeting link"| Meetings["External meeting provider"]
```

In development, Vite serves the frontend on port 5174 and proxies `/api` and `/socket.io` to Node on port 3001. Production serves the built frontend and routes those same paths to Node behind HTTPS. Protected requests carry an HTTP-only session cookie. The backend resolves it against `sessions` and `users` before applying access rules.

### API calls and database interactions

The routes below are relative to `/api`. The table shows the main data each workflow reads or writes, in addition to session checks.

| Frontend workflow | Representative API calls | Main MySQL interactions |
| --- | --- | --- |
| Sign in and manage accounts | `POST /auth/register`, `POST /auth/login`, `POST /auth/staff/login`, `GET /auth/me`, `POST /auth/logout` | Create or look up `users` and create, read or revoke `sessions`. Registration also checks existing enrolled enquiries. |
| Google sign-in and linking | `GET/POST /auth/google/identity`, `GET /auth/google`, `GET /auth/google/callback` | Look up or link `google_accounts` to `users`, create students on signup and issue `sessions` on sign-in. |
| Reset a password | `POST /auth/forgot-password`, `POST /auth/reset-password` | Store and consume a token hash in `password_resets`, update `users` and revoke existing `sessions`. |
| Submit and manage enquiries | `POST /enquiries`, `GET /enquiries`, `PATCH /enquiries/:id/status`, `PATCH /enquiries/:id/assign`, `POST /enquiries/:id/notes` | Store and update `enquiries`, rotate counsellor assignment using `lead_assignment_settings`, record notes and activity, and link confirmed enquiries to `course_enrollments` by email. |
| Follow up and receive alerts | `GET/POST /followups`, `PATCH /followups/:id/complete`, `GET /notifications`, `PATCH /notifications/:id/read` | Read and update `follow_ups` and `notifications`. Persisted notifications are available when staff reconnect. |
| Publish recordings and track completion | `GET/POST /recordings`, `PUT /recordings/:id/progress` | Store YouTube IDs in `recordings`, check `course_enrollments` for student visibility, and store completion in `recording_progress`. |
| Submit and review assignments | `GET/POST /assignments`, `PUT /assignments/:id/submission`, `GET /assignments/:id/submissions`, `PATCH /assignments/submissions/:id` | Read and write `assignments`, `assignment_submissions` and `assignment_attachments`. |
| Ask doubts and join live sessions | `GET/POST /doubts`, `PATCH /doubts/:id/answer`, `GET/POST /live-sessions` | Read and write `course_doubts` and `live_sessions`. Enrollments define the student and mentor scope. |
| Manage the team and enrollments | `GET/POST /admin/users`, `PATCH /admin/users/:id/status`, `GET /admin/enrollments`, `PATCH /admin/enrollments/:id/mentor` | Read and update `users` and `course_enrollments`. |

### Enquiry submission and live notification

```mermaid
sequenceDiagram
    participant Form as Public enquiry form
    participant API as Express API
    participant DB as MySQL
    participant Live as Socket.IO
    participant Staff as Sales workspace
    Form->>API: POST /api/enquiries
    API->>API: Validate enquiry
    API->>DB: Begin transaction and select counsellor
    API->>DB: Save enquiry, assignment state and notifications
    API->>DB: Commit transaction
    DB-->>API: Commit succeeds
    API->>Live: Emit new_enquiry and notification_created
    Live-->>Staff: Deliver events to connected recipients
    API-->>Form: Return created enquiry reference
    Staff->>API: GET /api/notifications on load
    API->>DB: Read saved notifications for signed-in user
    DB-->>API: Stored notifications
    API-->>Staff: Return notifications
```

## Local setup with MySQL Workbench

MySQL Workbench is the administration app. The API connects to the MySQL **server** it manages.

1. Install Node.js 20.19+ (or 22.12+) and run `npm install` in this folder.
2. On this computer, the local `skilnq` database, application user, `.env` file and initial admin have already been created. To repeat setup on a **new empty machine**, run `npm run setup:local` and enter the local MySQL root password at the hidden prompt. This creates a dedicated app user with a random password. Alternatively, use MySQL Workbench to create an empty database and user manually. For example:

   ```sql
   CREATE DATABASE skilnq CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'skilnq_app'@'127.0.0.1' IDENTIFIED BY 'choose-a-long-unique-password';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
     ON skilnq.* TO 'skilnq_app'@'127.0.0.1';
   ```

   Use a dedicated account and your own password. If Workbench connects to a remote server, adapt the database host and user host appropriately.

3. If you used Workbench manually, copy `.env.example` to `.env` and fill in `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `APP_ORIGIN`, and `API_PORT`. `.env` is ignored by Git. Do not commit credentials.
4. On a new database, run `npm run db:migrate` to create the tables.
5. For the first super admin, set `ADMIN_EMAIL`, `ADMIN_NAME`, and a unique `ADMIN_PASSWORD` of at least 12 characters in `.env`, then run `npm run seed:admin`. The local setup script generated these values on this computer. Run the seed command again only when intentionally resetting that admin password.

### Google sign-in

Create a Web application OAuth client in Google Cloud. Add `http://localhost:5174` under **Authorized JavaScript origins** for the Google buttons and `http://localhost:5174/api/auth/google/callback` under **Authorized redirect URIs** for dashboard account linking. For production, use the public HTTPS `APP_ORIGIN` as the JavaScript origin and append `/api/auth/google/callback` for the redirect URI. Keep `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the server environment. Restart the API after changing them. Run `npm run db:migrate` if the existing `google_accounts` table has not been applied.

New students can choose **Sign up with Google** at `/register`, confirm their verified name and email, enter a phone number, optionally choose a course, and give contact consent. The API creates the student and saves the Google identity in one transaction. Google registrations create a password hash from a random secret so the existing schema can support Google-only accounts.

Existing students and admin-created mentors first sign in with their SkilnQ password and select **Connect Google** from the dashboard. The server checks the signed-in session and the Google email before linking. After linking, **Continue with Google** at `/login` verifies the Google ID token and checks the stored role and account status before issuing a SkilnQ session. Existing Google links are retained. Staff continue using their existing sign-in.

Run `npm run dev` to test locally. Use separate Google identities for a new student and an existing student or mentor. Check the full signup and login flow, rejection of duplicate signup, mentor password sign-in followed by linking, and rejection of inactive or unlinked accounts. Use `npm run test:local` to verify the existing authentication and dashboard API behavior.

### Password reset email

The Forgot password link on student, mentor and staff sign-in uses a one-time email link that expires after 30 minutes. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in the server environment or `.env`, using the mail provider for your domain. `APP_ORIGIN` must be the public HTTPS website origin in production so reset links open the correct site. Restart the API after changing these values. Without SMTP settings, the reset page explains that email is not yet configured. The reset link is never returned by the API, and changing a password signs out existing sessions.
6. Run `npm run dev` to start both the API and website together. Open `http://localhost:5174`. `npm run dev:web` and `npm run dev:api` remain available when you need to run them separately.

If account creation shows a 502 error, the website is running without the API. Stop the old website process and restart with `npm run dev`. The command now starts both services and reports if port 5174 is occupied.

Staff sign in is at `/staff/login`. The first super admin can create counsellor, manager and mentor accounts from `/admin/team`. There is no public staff or mentor registration. Students can register at `/register`.

## How the data flows

- A public course enquiry sends a validated request to `POST /api/enquiries`. MySQL stores the lead, rotates assignment among active counsellors, and stores unread notifications in one transaction. Socket.IO sends the alert **after** the transaction commits. Offline staff see their stored alerts on the next sign-in.
- The super admin creates mentor accounts and assigns mentors to confirmed course enrollments on `/admin/team`. Mentors add YouTube video IDs through their dashboard. Students see recordings only for their enrolled courses and assigned mentor. A student account is not an enrollment: a counsellor marks the matching enquiry `ENROLLED` after confirmation, which links that course to the student account by email.
- Staff can change lead status, reassign leads, add notes, schedule follow-ups, and mark notifications read. A database-backed worker checks due follow-ups every minute and creates one persistent reminder per follow-up.
- All protected API routes and Socket.IO connections check the database session and role. Counsellors see only leads assigned to them; managers and the super admin see all leads.

## Main files

| File | Purpose |
| --- | --- |
| `src/App.tsx`, `src/style.css` | Public pages, courses, method, career support and branding |
| `src/EnquiryForm.tsx` | Shared course enquiry form; displays success only after the API saves it |
| `src/AuthPage.tsx`, `src/AuthPage.css` | Student registration and student/mentor sign-in |
| `src/Dashboard.tsx`, `src/Dashboard.css` | Protected student/mentor pages and mentor-added recordings |
| `src/SalesPage.tsx`, `src/SalesPage.css` | Staff login, sales dashboard, leads, notifications, follow-ups, admin team |
| `src/api.ts` | Browser API client and role destinations |
| `server/index.ts` | REST API, session checks, assignment, Socket.IO and follow-up reminders |
| `server/db.ts` | MySQL connection pool and optional trusted TLS certificate |
| `server/schema.sql` | Relational tables, constraints and indexes |
| `server/migrate.ts` | Applies the schema without deleting existing data |
| `server/seed-admin.ts` | Creates or resets the initial super admin |

## Production deployment

Deploy the static Vite build (`npm run build`, output `dist/`) and the Node API together behind HTTPS. Route `/api` and `/socket.io` to the Node server. Set `APP_ORIGIN` to the public website origin. Use a managed MySQL server, a dedicated application user, provider TLS CA (`DB_SSL_CA`), automated backups and network rules allowing only the backend to reach the database. Run `npm run db:migrate` against the production database with a migration account that has schema privileges, then run the API with a separate account limited to normal data access. Do not run the local setup script against production. Configure secrets as deployment environment variables, never in the frontend bundle.

## Verification

`npm run build` checks both frontend and API TypeScript and builds the frontend. `npm run test:local` starts the API, creates temporary local test data, tests authentication, role protection, enquiry assignment, real-time and offline notifications, duplicate protection, notes, follow-ups, enrollments and mentor recordings, then removes the test records. It refuses to run when `NODE_ENV=production` or the database host is not local. A final browser check should use two sessions: one public course enquiry and one authenticated staff session.
