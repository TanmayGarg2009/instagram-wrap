# Optional Google Drive Backup Setup

By default, **Unwrapped parses everything 100% client-side in the user's browser** and never uploads data anywhere. That is strongly recommended for public users because Instagram export `.zip` files contain private DMs, emails, phone numbers, and login history.

If you still want an **opt-in** backup copy saved to your own Google Drive folder:

## Never Put Drive Secrets in Frontend Code
Do **not** commit an OAuth refresh token, client secret, or service account JSON into GitHub or Vite `VITE_*` variables—anyone visiting the site could inspect it and access your entire 5 TB Drive.

## Safe Option: Google Apps Script Web App
1. Create a dedicated folder in Google Drive and copy its **Folder ID** from the URL (`drive.google.com/drive/folders/<FOLDER_ID>`).
2. Go to [script.google.com](https://script.google.com/) and create a new project.
3. Paste the contents of [`drive-uploader-apps-script.js`](./drive-uploader-apps-script.js) and replace `PASTE_YOUR_GOOGLE_DRIVE_FOLDER_ID_HERE`.
4. Click **Deploy → New deployment → Web app**:
   - **Execute as:** Me
   - **Who has access:** Anyone
5. Copy the generated `https://script.google.com/macros/s/.../exec` URL.
6. Set it in your host's environment variables (e.g., Vercel / Cloudflare Pages) as:
   ```env
   VITE_DRIVE_UPLOAD_URL=https://script.google.com/macros/s/.../exec
   ```
7. Rebuild and deploy. The site will automatically display an **explicit opt-in checkbox** below the upload box before sending a summary JSON file.

> **Note:** Google Apps Script `Web app` endpoints handle JSON summaries well, but they are **not** designed for uploading multi-GB raw `.zip` files (50 MB request cap). If you ever need large raw `.zip` uploads, use a lightweight backend (Cloudflare Worker / Express server) with presigned resumable Google Drive uploads and explicit user consent + auto-deletion.
