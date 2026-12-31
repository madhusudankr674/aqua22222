# Deploying Aqua Connect to Vercel (Permanent Image Uploads Fixed)

## Root Causes Found on `https://aquaconnect-fx1d.vercel.app/report`
1. **Firebase Storage bucket missing (`HTTP 404`)**: `https://firebasestorage.googleapis.com/v0/b/gen-lang-client-0062866103.firebasestorage.app/o` returned `404` because Storage was not enabled.
2. **Missing Vercel Serverless API route (`HTTP 405`)**: When Firebase Storage failed, the fallback `POST /api/uploads` hit Vercel's SPA rewrite and returned `405 Method Not Allowed` with `index.html`.
3. **Upload validation & compression bugs**: Empty `file.type` from mobile cameras was rejected, the 5 MB pre-compression limit blocked modern phone photos, images were compressed twice, and there was no dedicated `capture="environment"` camera button.

## Permanent Storage Priority (Works Automatically Everywhere)
1. **Vercel Blob** (`POST /api/uploads`) — used automatically when `BLOB_READ_WRITE_TOKEN` is set in Vercel.
2. **Firebase Storage** — used automatically if Storage is enabled in Firebase Console.
3. **Firestore `complaints/{complaintId}/photos/{photoId}` subcollection** — automatic zero-config permanent fallback so photo uploads and report submissions work immediately in preview and production even before external storage is configured.

## Optional: Using Vercel Blob for External CDN URLs
1. Push this project to your GitHub repository and import it into Vercel (or redeploy your existing Vercel project).
2. In **Vercel Dashboard → Storage → Create Database → Blob**, create a **public** Vercel Blob store and connect it to the project.
   - Vercel automatically adds `BLOB_READ_WRITE_TOKEN` to your project environment variables.
3. In **Vercel Dashboard → Settings → Environment Variables**, add:
   - `FIREBASE_API_KEY` (your Firebase Web API key from `firebase-applet-config.json` — used server-side by `/api/uploads.ts` to verify the citizen's Firebase ID token).
4. In **Firebase Console → Authentication → Settings → Authorized domains**, verify your Vercel domain (`aquaconnect-fx1d.vercel.app`) is listed so Google Sign-In works.
5. **Redeploy** on Vercel. `vercel.json` routes `/api/uploads` directly to the serverless function (`api/uploads.ts`) instead of `index.html`.

## Optional: Using Firebase Storage Instead
If you prefer Firebase Storage directly:
1. Enable **Storage** in the Firebase Console for your project.
2. Deploy `storage.rules`: `firebase deploy --only storage`
3. Deploy `firestore.rules`: `firebase deploy --only firestore:rules`

## Verifying the Production Fix
- `GET https://<your-domain>/api/uploads` should return JSON `405` (`METHOD_NOT_ALLOWED`) instead of `index.html`.
- On `/report`, sign in with Google, attach a JPG/JPEG/PNG photo (gallery or mobile camera), verify preview + compression ratio, submit the report, and confirm the permanent HTTPS photo URL appears on `/track`.
