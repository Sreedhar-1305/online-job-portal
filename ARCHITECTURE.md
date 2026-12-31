# Online Job Portal Architecture

React serves the public job board and the job seeker, employer, and administrator dashboards. A same-origin HTTPS reverse proxy serves the React build and routes requests to four independently deployable Java Spring Boot services. Each service owns a database with Flyway migrations. They support separate MySQL databases on the same server and H2 files for local development.

```mermaid
flowchart LR
    Browser["Browser running React"] --> Proxy["HTTPS reverse proxy"]
    Proxy --> Auth["Authentication"]
    Proxy --> Profiles["Profiles"]
    Proxy --> Jobs["Jobs"]
    Proxy --> Apps["Applications"]
    Profiles -->|Validate session| Auth
    Jobs -->|Validate session| Auth
    Apps -->|Validate session| Auth
    Jobs -->|Check company ownership| Profiles
    Apps -->|Authorize submission and job ownership| Jobs
    Apps --> Files["Private résumé storage"]
```

## Service boundaries

| Maven project | Owns | Public API |
| --- | --- | --- |
| `backend/authentication-service/` | User IDs, credentials, roles, sessions, password reset email, and account suspension | `/api/auth/**`, `/api/admin/accounts/**` |
| `backend/profile-service/` | Job seeker profiles and company profiles. A company has one employer account in the first release. | `/api/me/profile`, `/api/employer/company` |
| `backend/job-service/` | Job listings, public search, publication, closure, moderation, and application admission decisions | `/api/jobs/**`, `/api/employer/jobs/**`, `/api/admin/jobs/**` |
| `backend/application-service/` | Application records, hiring statuses, and immutable PDF résumé versions in private storage | `/api/applications/**`, `/api/employer/applications/**`, `/api/resumes/**` |

The React app lives in `frontend/` and uses Vite. Services reference external records by stable IDs and communicate through authenticated internal APIs. Each service reads and writes its own database.

## Role portals and shared login

One React app provides three portal areas. Each has its own layout, navigation, and dashboard.

| Route | Who uses it | Main screens |
| --- | --- | --- |
| `/jobs` | Visitors and signed-in users | Public job search and listing details |
| `/login` | All roles | Shared sign-in and password reset link |
| `/job-seeker/*` | Job seekers | Profile, résumé, and application history |
| `/employer/*` | Employers | Company profile, job listings, and applicant review |
| `/admin/*` | Administrators | Listing moderation and account suspension |

The shared login page submits credentials to Authentication. React reads the verified portal role from the authenticated session and opens the corresponding dashboard. If someone was sent to login from a protected page, React returns them there only when the destination is a local route allowed for their role. On refresh or direct navigation, React checks the session before rendering the portal. Expired sessions go to `/login`, and signed-in users who open another role's portal see an access-denied page.

Self-registration creates job seeker or employer accounts. Administrator access is granted by an authorized operator. React controls navigation and rendering, while the backend independently checks roles and resource ownership on every protected API request.

## Authentication and authorization

Authentication issues a Secure, HttpOnly session cookie and a session-bound CSRF token for React to send on state-changing requests. Feature services validate protected requests through a private Authentication endpoint. Authentication checks the session, active account, and CSRF token where required, then returns the user ID and roles. Feature services enforce resource ownership. Logout and account suspension revoke sessions. Protected requests return HTTP 503 when session validation is unavailable. Public job search remains available.

## Job and application workflows

- **Publish and search.** Jobs verifies the employer session and retrieves that employer's company name from Profiles when creating a draft. The listing stores the company name as it was when the draft was created and uses the employer's sign-in email as its owner key. A valid draft can be published, a published job can be edited or closed, and closure removes it from public results. Public search supports keyword, location, and employment-type filters and pagination.
- **Submit an application.** Applications validates applicant ownership of the résumé, then saves a pending submission with its immutable résumé reference and a unique job-and-applicant constraint. Jobs records an admission decision in a transaction that locks the same listing row used for closure and moderation. Admission requests are idempotent by submission ID. Applications marks the record **Submitted** only after acceptance and keeps pending records out of employer views. A background retry reconciles pending records after timeouts or service restarts by replaying the same admission request. A definitive rejection leaves no submitted application.
- **Review and download.** Applications verifies job ownership with Jobs before exposing employer views or downloads. Applicants can view their own records and résumés. Employers can access the submitted résumé for their own jobs and update applications to **Under review**, **Shortlisted**, **Rejected**, or **Hired**. Closing or moderating a job preserves existing applications.
- **Moderate.** React provides staff screens for removing listings through Jobs and suspending accounts through Authentication.

## Deployment and verification

Build React as static assets and deploy each service as an executable JAR. Keep internal endpoints off the public proxy. Supply database, service, and email credentials through deployment secrets. Back up all service databases and private résumé storage and test restoration.

Verify that each role can sign in through the shared page and reach its own portal, including authorized deep links and expired sessions. Verify that another role's portal and protected API requests are denied. Test the publish-to-hire flow, account suspension across services, résumé access, concurrent closure and admission, and recovery after an admission succeeds but its response is lost. Check keyboard access and mobile layouts for the public pages and dashboards.
