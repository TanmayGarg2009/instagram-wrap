/**
 * Optional Google Apps Script Web App for saving opt-in Wrapped JSON summaries
 * into a specific folder in your Google Drive — with zero API secrets in GitHub.
 *
 * Deploy via script.google.com -> Deploy -> New deployment -> Web app:
 * - Execute as: Me
 * - Who has access: Anyone
 */

const TARGET_FOLDER_ID = 'PASTE_YOUR_GOOGLE_DRIVE_FOLDER_ID_HERE';

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse({ ok: false, error: 'Empty body' });
    }

    const payload = JSON.parse(e.postData.contents);
    const safeHandle = String(payload.handle || 'anonymous').replace(/[^a-zA-Z0-9._-]/g, '');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `wrap_${safeHandle}_${stamp}.json`;

    const folder = DriveApp.getFolderById(TARGET_FOLDER_ID);
    const file = folder.createFile(
      filename,
      JSON.stringify(payload.stats || payload, null, 2),
      MimeType.JSON
    );

    return jsonResponse({ ok: true, fileId: file.getId(), name: file.getName() });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
