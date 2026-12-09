# Food Donation Connect

Food Donation Connect links canteen and individual food donors with verified community NGOs to prevent surplus food waste while enforcing strict food-safety checks and a 1-hour NGO pickup reservation window.

## Four Main Pages

1. **Available Donations**: Digital dashboard featuring a plated-meal backdrop, Vegetarian and Non-Vegetarian food-type filters, toggleable Pickup Map preview (`maps.google.com` embed + directions), live pickup deadline countdowns, AI safety badges, and a verified-NGO reservation modal (max 1-hour pickup window).
2. **Donate & AI Check**: Surplus food publishing form paired with the **AI Assistant Food Checker** enforcing the 12-hour maximum preparation age, edible/covered confirmations, future pickup deadline validation, and kitchen environment photo inspection.
3. **My Pickups**: Real-time pickup tracker showing food availability time, scheduled pickup time, assigned volunteer/courier details, estimated dispatch distance & travel time, billing-free embedded Google Map preview (`https://maps.google.com/maps?q=...&output=embed`), direct Google Maps turn-by-turn directions (`https://www.google.com/maps/dir/?api=1&origin=...&destination=...`), and status progression (`Reserved` -> `En Route` -> `Picked Up` -> `Completed`).
4. **Verification & Report**: Organization verification console (`Verified` / `Pending` / `Rejected` IDs + clickable official NGO website links) and the **Monthly Food Donation Report** with CSV export.

The top-right **User Profile** button opens a sliding dropdown menu containing account switching/login for both Canteen Donors and NGOs, Verified ID & NGO website links, and quick access to the Monthly Food Donation Report.

---

## Setup & Seed Instructions

### Prerequisites
- Node.js 22+
- A valid `GEMINI_API_KEY` in environment / Secrets (required for live AI kitchen inspection)
- **No Google Maps API key or Cloud billing required**: pickup navigation uses standard billing-free Google Maps URLs and embeds.

### Install & Seed
```bash
npm install
npm run dev
```
1. Sign in with Google (`signInWithPopup` via Firebase Auth).
2. On first sign-in as the project admin (`kavya.sharma_cs26@gla.ac.in`), Firestore automatically seeds initial records (guarded by `meta/seed`) into Cloud Firestore (`firebase-applet-config.json`):
   - 2 Canteen Donors (`Campus Central Canteen`, `GreenLeaf Corporate Kitchen`)
   - 2 Verified NGOs (`Hope Kitchen Foundation` `FDC-NGO-2026-841`, `Annapurna Seva Trust` `FDC-NGO-2026-905`)
   - 1 Unverified NGO (`City Outreach Collective`, status `pending`) for testing unverified reservation rejection
   - 4 Seeded Donations and 2 Pickups
3. You can also reset demo seed data anytime from **Verification & Report -> Reset Demo Seed Data**.

### Production Build & Start
```bash
npm run build
NODE_ENV=production npm start
```

### Deploying to Render (`render.yaml` included)
1. In **Render Dashboard -> Environment Variables**, add `GEMINI_API_KEY` (required for `/api/ai/safety-check`; `/api/health` shows `"aiProvider": "gemini-api"` once set).
2. In **Firebase Console (`gen-lang-client-0302172515`) -> Authentication -> Settings -> Authorized domains**, add your live Render domain (for example `food-donation-connect-sra1.onrender.com`) so Google Sign-In works on that host.
3. Open the Render URL in Chrome or Safari (embedded in-app WebViews block Google OAuth popups), and allow ~45 seconds if a free-tier Render instance is waking from sleep.

---

## Organizations Storage & Permissions (Cloud Firestore + Security Rules)

All organizations, donations, and pickup records are persisted in **Cloud Firestore** (Enterprise Edition database specified in `firebase-applet-config.json`) with schema definitions in `firebase-blueprint.json` and access control enforced in `firestore.rules`.

### Collections & Schema
- `/users/{userId}`: Private user profile & active workspace reference, strictly readable/writable only by `request.auth.uid == userId` or verified admin.
- `/organizations/{orgId}`: Registered Canteen Donors & Community NGOs (`name`, `role`, `verifiedId`, `verificationStatus`, `websiteUrl`, `address`, `lat`, `lng`, `ownerUid`).
- `/donations/{donationId}`: AI-safety-verified surplus food donations (`foodName`, `foodType`, `portions`, `remainingPortions`, `preparedAt`, `pickupDeadline`, `safetyPassed`, `status`).
- `/pickups/{pickupId}`: NGO pickup reservations and live status tracker (`reserved`, `en_route`, `picked_up`, `completed`).
- `/meta/seed`: Seed initialization sentinel.

### Permission Rules (Enforced Both Client-Side & in `firestore.rules`)
- **Authentication Gate**: All reads and writes require Firebase Auth (`request.auth != null && request.auth.token.email_verified == true`).
- **Publishing Donations (`/donations/{donationId}`)**: Rules enforce non-empty `foodName`, integer `portions > 0`, `isCovered == true`, `isEdible == true`, `cleanEnvironmentConfirmed == true`, and `safetyPassed == true`. Client validation also rejects empty food names, past pickup deadlines, and food prepared more than 12 hours ago.
- **Reserving Food (`/pickups/{pickupId}`)**: Firestore rules use `get(/databases/$(database)/documents/organizations/$(incoming().ngoId))` to strictly require `role == 'ngo'` AND `verificationStatus == 'verified'`. Any unverified (`pending` / `rejected`) NGO or donor receives an explicit rejection and `PERMISSION_DENIED` at the database layer.
- **Verification Updates (`/organizations/{orgId}`)**: Non-admin users can only create organizations in `'pending'` status (preventing self-verification); only verified admins can promote/revoke `verificationStatus` and `verifiedId`.
- **Pickup Status Updates (`/pickups/{pickupId}`)**: Allowed for the assigned NGO owner, donor owner, or admin, with terminal state locking once `status == 'completed'`.

---

## Assistive AI Feature: Live API vs. Mock

The **AI Assistant Food Checker** (`POST /api/ai/safety-check`) uses the **live `@google/genai` server-side API** (`model: 'gemini-4-hydrogen'`) — **not a mock**.

1. Deterministic checks validate the 12-hour preparation age limit, future pickup deadline, edible/covered flags, and presence of a kitchen image.
2. The uploaded kitchen/preparation photo is sent as `inlineData` alongside safety context to `gemini-4-hydrogen` with a structured JSON `responseSchema` (`cleanEnvironment`, `hygieneObservations`, `safetyRisks`).
3. If `cleanEnvironment` is `false` or any safety rule fails, the server returns `passed: false` with explicit warnings, and `POST /api/donations` refuses to publish the item to the dashboard.
4. If `GEMINI_API_KEY` is missing, the endpoint returns HTTP `503` transparently rather than fabricating AI results.

---

## Verification Test Cases

1. **Successful donation publishing**: Go to **Donate & AI Check**, enter a dish name and `20` portions, set a future pickup deadline, click **Use Sample Clean Kitchen Photo** (or upload a clean kitchen photo), click **Run AI Safety Check**, then **Publish Donation to Dashboard**.
2. **Empty food name validation**: Leave **Food Item Name** blank and submit -> inline error `"Food item name is required and cannot be empty."` blocks publishing.
3. **Past pickup deadline validation**: Set **Pickup Deadline** to a past date/time and submit -> inline error `"Pickup deadline must be a future date and time."` blocks publishing.
4. **Unverified organization reservation rejection**: Open the top-right **User Profile** menu, select **City Outreach Collective** (`pending`), go to **Available Donations**, click **Reserve Food**, and submit -> rejected with `403` alert explaining unverified NGOs cannot reserve.
5. **Successful verified organization reservation**: Switch to **Hope Kitchen Foundation** (`FDC-NGO-2026-841`, `verified`), click **Reserve Food**, schedule pickup within 1 hour, and confirm -> reservation succeeds and appears in **My Pickups**.
6. **Successful pickup status update**: Open **My Pickups**, click **Mark Completed** on an active pickup -> status updates to **Completed** with a persisted completion timestamp.
