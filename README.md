# Online Job Portal

See [ARCHITECTURE.md](ARCHITECTURE.md) for the service boundaries and role portals.

## Run on Windows

Install JDK 21 and Node.js 22.12 or later. Set `JAVA_HOME` to the JDK directory or put the JDK on `PATH`. The first build needs internet access for Maven and npm downloads. The included Maven Wrapper supplies Maven.

From PowerShell in the project folder, run:

```powershell
.\run-project.bat
```

This builds the frontend and backend, then starts React and all four services in separate windows. Once they start, open [http://localhost:5173/login](http://localhost:5173/login). Use [Create an account](http://localhost:5173/register) to register as a job seeker or employer. To stop the project, press Ctrl+C or close each launched window. Stop existing instances before running the launcher again.

Run `.\build-project.bat` to build without starting anything. For local development with automatic frontend reload, stop the React preview window and run `npm run dev` from `frontend`.

## React frontend

Use Node.js 22.12 or later. The frontend build was verified with Node.js 24.

```sh
cd frontend
npm install
npm run dev
```

Open the Vite URL and use `/register` to create a job seeker or employer account. All roles sign in at `/login`. Employers save a company profile at `/employer`, then create and publish job drafts. Anyone can browse and filter open jobs at `/jobs`. Job seekers upload a PDF résumé up to 5 MB at `/job-seeker`, apply from a job's detail page, and track the result under **My applications**. Employers use **View applications** on their own job posts to download the submitted résumé and update the status.

## Optional Google sign-in

Create a Google OAuth web client with the authorized JavaScript origin `http://localhost:5173` for local development. Set `$env:GOOGLE_CLIENT_ID = 'your-web-client-id.apps.googleusercontent.com'` in PowerShell before starting the authentication service. Use the site's HTTPS origin for deployment. No client secret is needed.

The sign-in page uses Google's popup and sends the ID token to the authentication service. Existing job seekers and employers can sign in with a matching verified Gmail or Google Workspace address. Administrators use passwords. No accounts are automatically created. Without the client ID, the button explains that Google sign-in is unavailable.

## Career profile and résumé studio

In **My profile**, use quick links to jump to a section and edit it independently. The completion bar counts filled profile fields. Cancel or press Escape to discard an edit. The profile service stores career details and a square JPEG thumbnail in the database. Existing profiles do not need to be recreated.

Under **Certifications**, choose **Upload certificate** to upload a private PDF up to 5 MB. Each upload appears as a separate download and leaves the certification text unchanged. Only the signed-in owner can list and download their files. The service checks the filename, media type, size and PDF header and end marker. These checks do not scan for malware.

Profiles serves `/api/me/profile/certificates` and its download paths. Flyway migration V3 adds certificate metadata to the profile database. Set `CERTIFICATE_STORAGE_DIR` to a persistent, writable directory outside the web root (default `./data/certificates` relative to the service). Back up the directory and database together. Use a separate temporary directory for demos with disposable databases.

In **Job seeker → Studio**, use **Create résumé** for a working draft, live preview and browser Print → Save as PDF. Leaving the page discards the draft. Export before leaving. The editor and checker do not submit applications or change saved résumés.

Select common skills or enter other skills. Add company names, employment dates and total years of experience, or choose Fresher or N/A. Use the same optional fields for schooling, intermediate, university and postgraduate entries. Enter your institution under **School name** and skip fields that do not apply. Use the year calendars for course dates and enter a percentage for each qualification. Ongoing work and courses support Currently employed and Currently pursuing. Add multiple projects with names, skills, durations and descriptions, and certifications with names, types and issue dates. Additional text stays alongside the structured entries in the preview, PDF and ATS draft.

The ATS checker accepts pasted text, the working draft or a local PDF. Pasted text and keyword matching stay in the browser. PDF extraction uses the local Java profile service and an existing pdftotext executable. Set PDFTOTEXT_PATH to its absolute path if it is not on PATH or at the standard Git for Windows location. No cloud extraction service is used. Run the service locally for local-only processing. Without a working executable, paste text instead.

PDF limits are 5 MB, 20 pages, 256 KiB of extracted text and a 10-second output timeout. There is no OCR. The service uses a temporary PDF, stops the reader before deletion and retries temporary file locks. A machine crash, forced process termination or persistent OS lock can prevent immediate cleanup. For those cases check the service's Java temporary directory for portal-check-*.pdf. The checker uses English headings and literal keywords. It does not grade candidates or predict hiring outcomes.

The optional 3D preview loads the official Spline runtime on demand when VITE_SPLINE_SCENE is set at build time. Use a licensed .splinecode export for a deployment. The demo uses the official runtime README cube example. It needs network access when selected. The landscape is the default.

## Browser regression tests

Build with `build-project.bat` first. With Chrome installed, run the following from the frontend directory.

```powershell
node scripts/test-roles.mjs
```

The suite launches four temporary Java services on loopback ports 18081–18084 and previews the production UI on port 4411. It uses disposable H2 databases, synthetic accounts and a temporary résumé directory. It checks account access, profiles, posting, search, applications, downloads, review decisions, pagination and logout. Dashboard screenshots are saved in `.shots/`.

For public page accessibility and responsive checks, start the regular backend services and run `node scripts/check-design.mjs` in the frontend directory. It uses port 4400.

## Spring Boot backend

Use JDK 21. The commands below start Authentication and Profiles manually if you only need sign-in and profile editing.

```powershell
cd backend
.\mvnw.cmd package
$env:AUTH_COOKIE_SECURE = 'false' # Local HTTP only
java -jar authentication-service/target/authentication-service-0.1.0-SNAPSHOT.jar
```

Start Profiles from a second terminal in `backend`.

```powershell
java -jar profile-service/target/profile-service-0.1.0-SNAPSHOT.jar
```

To provision an administrator, set `PORTAL_ADMIN_EMAIL` and `PORTAL_ADMIN_PASSWORD` before starting Authentication. Use a unique password of at least 12 characters and at most 72 UTF-8 bytes. Once the account is created, remove the provisioning variables from the environment. Restarting with the same administrator email preserves its existing password.

Authentication defaults to a local H2 file. Deploy behind HTTPS with secure cookies enabled and proxy `/api/auth/**` to Authentication. Accounts persist across restarts. Sessions last until logout, timeout, or an Authentication service restart.

| Service | Local port |
| --- | --- |
| Authentication | 8081 |
| Profile | 8082 |
| Job | 8083 |
| Application | 8084 |

Each service starts independently and exposes `/actuator/health`. Route `/api/me/profile` and `/api/employer/company` to Profiles, `/api/jobs/**` and `/api/employer/jobs/**` to Jobs, and `/api/resumes/**`, `/api/applications/**`, and `/api/employer/applications/**` to Applications. Keep `/internal/jobs/**` on the private service network. The Windows launcher generates a shared `JOBS_SERVICE_TOKEN` when needed. When running services separately, configure the same strong token in Jobs and Applications, and set `AUTH_SERVICE_URL`, `PROFILE_SERVICE_URL`, and `JOB_SERVICE_URL` if the services run on different origins.

Applications stores uploaded PDF files in `backend/data/resumes` when started by the launcher. Mount a persistent private directory through `RESUME_STORAGE_DIR` for deployment and back it up with the Applications database.

## Run with MySQL

Use MySQL 8.0 or later. From the project directory, open an administrative MySQL session with `mysql -u root -p` and run:

```sql
SOURCE backend/mysql/create-databases.sql;
CREATE USER 'portal_auth'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'portal_profiles'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'portal_jobs'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
CREATE USER 'portal_applications'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
GRANT ALL PRIVILEGES ON job_portal_auth.* TO 'portal_auth'@'127.0.0.1';
GRANT ALL PRIVILEGES ON job_portal_profiles.* TO 'portal_profiles'@'127.0.0.1';
GRANT ALL PRIVILEGES ON job_portal_jobs.* TO 'portal_jobs'@'127.0.0.1';
GRANT ALL PRIVILEGES ON job_portal_applications.* TO 'portal_applications'@'127.0.0.1';
```

Save each generated password, then run the following in PowerShell from the project directory. Enter the MySQL passwords at the prompts.

```powershell
$env:AUTH_DB_URL = 'jdbc:mysql://127.0.0.1:3306/job_portal_auth'
$env:AUTH_DB_USERNAME = 'portal_auth'
$env:AUTH_DB_PASSWORD = (Get-Credential -UserName portal_auth -Message 'Authentication database').GetNetworkCredential().Password
$env:PROFILE_DB_URL = 'jdbc:mysql://127.0.0.1:3306/job_portal_profiles'
$env:PROFILE_DB_USERNAME = 'portal_profiles'
$env:PROFILE_DB_PASSWORD = (Get-Credential -UserName portal_profiles -Message 'Profiles database').GetNetworkCredential().Password
$env:JOB_DB_URL = 'jdbc:mysql://127.0.0.1:3306/job_portal_jobs'
$env:JOB_DB_USERNAME = 'portal_jobs'
$env:JOB_DB_PASSWORD = (Get-Credential -UserName portal_jobs -Message 'Jobs database').GetNetworkCredential().Password
$env:APPLICATION_DB_URL = 'jdbc:mysql://127.0.0.1:3306/job_portal_applications'
$env:APPLICATION_DB_USERNAME = 'portal_applications'
$env:APPLICATION_DB_PASSWORD = (Get-Credential -UserName portal_applications -Message 'Applications database').GetNetworkCredential().Password
.\run-project.bat
```

Flyway creates the tables on startup. Existing H2 data stays in its original files. Register new accounts when starting with an empty MySQL database.

## Add demo data

Start the project with the database you want to populate. With the frontend available at `http://localhost:5173`, run this from the project directory in a second PowerShell window:

```powershell
npm.cmd --prefix frontend run seed:demo
```

The seed creates two employers, three job seekers, five job posts, three sample PDF résumés, and four applications. It prints the demo emails and a randomly generated shared password. Sign in with any of the printed emails at `/login`.

Keep the password for reruns. Set `PORTAL_DEMO_PASSWORD` before running the command again to reuse the existing demo accounts. Run the seed against a development database.
