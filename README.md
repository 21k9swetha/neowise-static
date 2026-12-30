# Neowise EduTech

A public landing page and owner-only project dashboard. Requires Node.js 24 or later. Local development uses the built-in SQLite driver, and Vercel uses Neon Postgres.

## Run locally

```sh
npm ci
npm start
```

Visit [http://localhost:3000](http://localhost:3000). Open [the admin dashboard](http://localhost:3000/admin) and use the owner setup code printed in the terminal to create the first account. After signup, the dashboard uses email and password and owner registration closes.

Ignited Minds Study Hall and Ekalavya AI are published on first startup, including for an existing database. The owner can edit them like any other project.

Create a project with a title, category, short description, live link, and thumbnail. Upload or paste a PNG, JPEG, WebP, or GIF up to 3 MB, or provide a public HTTPS thumbnail URL. Use **Publish project** to put the listing on the homepage. **Save draft** keeps it private. Use **Save as draft** while editing to take a project off the homepage.

Use **Client testimonials** in the owner dashboard to publish approved quotes on the Solutions view. Previously published quotes can be unpublished and republished.

## Student portal

`/student` signs students in to the web portal by verifying their mobile number. A profile saved on one device is available after verifying the same number on another device. Each browser has its own session. The portal links to the [official Android app](https://play.google.com/store/apps/details?id=co.amy.bsxdl) for native courses, documents, chats, payments, and downloads. Existing Android account data and entitlements require an integration with the app's account provider.

Use **Student notifications** in the owner dashboard to publish an announcement to the student bell. Read status follows the verified student account across devices. Notifications appear in the web portal while it is open.

The course purchase state selector previews the web flow and links to the same official Android app. Students confirm their state in the app before completing checkout.

To enable web playback for the listed Mock Interviews lessons, set `NEOWISE_IGP_INTRO_VIDEO_URL` and `NEOWISE_IGP_ELITMUS_VIDEO_URL` to authorized, browser-playable HTTPS MP4 or WebM URLs. Without a direct media URL, the portal links to the official Android app for the lesson.

For a local-only preview, set `$env:NEOWISE_STUDENT_DEMO='1'` in PowerShell before `npm start`. Open the student portal, use the prefilled demo number, and click **Generate demo OTP**. Enter the generated code shown on the page and use fictional profile details. The demo is disabled in production and only works when bound to a loopback address.

To deliver real SMS codes, configure `TWILIO_VERIFY_SERVICE_SID`, `TWILIO_API_KEY_SID`, and `TWILIO_API_KEY_SECRET` as server-side secrets. Enable SMS for your destination countries in the [Twilio Verify service](https://www.twilio.com/docs/verify/sms) and validate delivery before launch. Configure HTTPS and a persistent data directory as described below.

## Hosting

On Vercel, connect a Neon Postgres database to the project so the production environment receives `DATABASE_URL`. The app creates its tables and seeds the initial public portfolio on first startup. Configure `NEOWISE_PUBLIC_ORIGIN` and `NEOWISE_SETUP_CODE` for production as described below. Keep local SQLite files and credentials out of deployments.

Run the Node app behind an HTTPS proxy with `NODE_ENV=production`, `NEOWISE_PUBLIC_ORIGIN` set to the site's HTTPS origin, and a persistent writable directory configured via `NEOWISE_DATA_DIR`. Set a strong random `NEOWISE_SETUP_CODE` as a server secret for first-owner signup, then remove it from the host environment after the account exists. Preserve the SQLite data directory across deployments. `PORT` defaults to 3000 and `HOST` defaults to 0.0.0.0 in production.

The forest crop, Neowise artwork, project thumbnails, and contact details use the supplied references. The homepage hero uses two generated editorial images to introduce EduTech and Solutions.

## Public website SEO and portal layout

The public website uses one shared navigation and footer template. Signed-in students have a persistent workspace sidebar on wide screens and a modal menu on compact screens. Course, profile, calendar, test and report components remain connected to the existing routes and APIs.

The six public pages have unique titles and descriptions. `/robots.txt` links to `/sitemap.xml` when the canonical origin is configured; the sitemap lists only public pages. Set `NEOWISE_PUBLIC_ORIGIN` to the chosen HTTPS production origin (Vercel production URL is a fallback). `/student` and `/admin` retain `noindex`. Review the rendered canonical and sitemap after deploying; local checks do not establish live search indexing.
