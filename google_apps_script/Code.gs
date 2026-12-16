/**
 * Data receiver for the "How many dots?" online task.
 *
 * Receives each data file from the participant's browser and saves it in
 * one Google Drive folder. Set-up (once): see README.md in this folder.
 *
 * The task sends:  { study: "...", filename: "...", content: "..." }
 * as the body of a POST request (Content-Type text/plain).
 */

// ID of the Google Drive folder that should receive the files.
// It is the last part of the folder's address:
//   https://drive.google.com/drive/folders/THIS_PART_IS_THE_ID
const FOLDER_ID = "PASTE_THE_FOLDER_ID_HERE";

// Must match STUDY_KEY in js/config.js. Requests with another key are refused.
const STUDY_KEY = "contrast-subitizing";

// Safety limits
const MAX_CHARS = 5 * 1024 * 1024;                 // 5 million characters per file
const NAME_OK = /^[A-Za-z0-9_.\-]{1,120}$/;         // letters, digits, _ . - only
const TYPES = { ".csv": "text/csv", ".json": "application/json" };

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.study !== STUDY_KEY) return reply_(false, "wrong study key");

    const name = String(body.filename || "");
    if (!NAME_OK.test(name)) return reply_(false, "bad file name");
    const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
    if (!TYPES[ext]) return reply_(false, "file type not allowed");

    const content = String(body.content || "");
    if (content.length === 0 || content.length > MAX_CHARS) {
      return reply_(false, "file empty or too large");
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const folder = DriveApp.getFolderById(FOLDER_ID);
      const existing = folder.getFilesByName(name);
      if (existing.hasNext()) {
        // Same name again (e.g. the browser retried): overwrite, so there is
        // never more than one copy of a file.
        existing.next().setContent(content);
      } else {
        folder.createFile(name, content, TYPES[ext]);
      }
    } finally {
      lock.releaseLock();
    }
    return reply_(true, "saved " + name);
  } catch (err) {
    return reply_(false, String(err));
  }
}

// Opening the web-app address in a browser shows this: a quick way to check
// that the deployment works.
function doGet() {
  return reply_(true, "The data receiver for '" + STUDY_KEY + "' is running.");
}

function reply_(ok, message) {
  return ContentService
    .createTextOutput(JSON.stringify({ ok: ok, message: message }))
    .setMimeType(ContentService.MimeType.JSON);
}

// Run this once from the editor (select testSave, click Run) to check that
// the script can write into the folder. It creates _test_receiver_check.csv.
function testSave() {
  const fake = { postData: { contents: JSON.stringify({
    study: STUDY_KEY, filename: "_test_receiver_check.csv",
    content: "a,b\n1,2\n" }) } };
  Logger.log(doPost(fake).getContent());
}
