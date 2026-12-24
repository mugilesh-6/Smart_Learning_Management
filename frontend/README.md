# SmartLearn frontend

Responsive, multi-page HTML/CSS/vanilla JavaScript frontend. Bootstrap 5, Bootstrap Icons, and Chart.js are loaded from their public CDNs. The sample learner, role, course, progress, and management data lives in `js/mock-data.js`.

## Run with VS Code Live Server

1. Start the FastAPI backend using the setup in the repository root README.
2. In VS Code Live Server settings, set **Port Number** to `5173`. The existing backend allows the `http://localhost:5173` origin by default.
3. Right-click `frontend/index.html`, select **Open with Live Server**, and use the `http://localhost:5173` address.
4. Register through the API or choose **Log in → Open learner demo** to explore the locally stored sample data.

The frontend calls `http://localhost:8000/api` by default. On the learner dashboard, **Configure API connection** lets you change the base URL. Signed-in learner activity is sent to the existing API. Without a signed-in API session, learner pages use clearly labeled demo data stored in this browser's local storage.

Trainer and administrator screens are interactive previews backed by local sample data. The current backend schema/API does not implement trainer or administrator accounts or management routes; those screens do not write to PostgreSQL. Phone numbers are also browser-only because the learner API/schema does not include a phone field.

## Pages

- `index.html` — product landing page and role previews
- `login.html`, `register.html` — learner API authentication and validation
- `dashboard.html`, `profile.html`, `skills.html`, `courses.html`, `progress.html`, `reports.html` — learner workspace
- `trainer.html`, `admin.html` — local interactive management previews

The report's **Save as PDF** action opens the browser print dialog; choose **Save as PDF** there. The app does not upload or generate a server-side PDF.

## Notes

- Use `localhost`, not `127.0.0.1`, for the default Live Server origin and backend CORS configuration.
- Keep real credentials and tokens out of source files. The frontend stores the access token in session storage by default; selecting **Remember me** stores it in local storage.
- CDN assets require an internet connection. Core content remains readable if the font CDN is unavailable.
