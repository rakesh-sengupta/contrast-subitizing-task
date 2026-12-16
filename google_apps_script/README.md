# Saving the data to Google Drive (one-time set-up, supervisor)

The task sends each participant's files to a small Google Apps Script
"web app", which saves them into one Google Drive folder. Nothing else is
needed: participants and the intern only ever use the GitHub Pages link.

If you already have a receiver script for other experiments that accepts
`{study, filename, content}` and writes a file, you can point
`GOOGLE_SCRIPT_URL` at it instead (check that its study key matches).

## Steps (about 10 minutes)

1. **Make the folder.** In Google Drive, create a folder, e.g.
   `contrast-subitizing-data`. Open it and copy the ID from the address bar
   (the part after `/folders/`).
2. **Make the script.** Go to <https://script.google.com> →
   **New project**. Delete the sample code, paste in all of `Code.gs` from
   this folder, and paste the folder ID into `FOLDER_ID`. Save.
3. **Allow access.** In the function menu at the top choose `testSave`,
   click **Run**, and approve the permissions it asks for (Google will warn
   that the app is unverified, because it is your own script: choose
   *Advanced → Go to … (unsafe)*). A file `_test_receiver_check.csv` should
   appear in the folder. Delete it.
4. **Publish it.** Click **Deploy → New deployment**. Type: **Web app**.
   *Execute as:* **Me**. *Who has access:* **Anyone**. Click **Deploy** and
   copy the **Web app URL** (it ends in `/exec`).
5. **Check it.** Open that URL in a browser. It should say
   `"The data receiver for 'contrast-subitizing' is running."`
6. **Connect the task.** In the GitHub repository, edit `js/config.js` and
   paste the URL into `GOOGLE_SCRIPT_URL: "…/exec",`. Commit.
7. **Test end to end.** After a minute, open
   `https://rakesh-sengupta.github.io/contrast-subitizing-task/?short=1&skipchinrest=1&pid=CHECK1`,
   finish it, and check that three files appear in the folder:
   `_test_CHECK1.csv`, `_test_session_CHECK1.csv`, `_test_raw_CHECK1.json`.

## Good to know

- **"Anyone" access** is needed because participants are not signed in to
  Google. The script only accepts `.csv`/`.json` files with plain names, up
  to 5 MB, carrying the right study key, and writes only into this folder.
- **If you change `Code.gs` later**, use **Deploy → Manage deployments →
  Edit → Version: New version**, so the URL stays the same.
- **Sharing with the intern:** share the folder with her as *Viewer* so she
  can download the files for the analysis. She does not need the script.
- **Same file name twice** (e.g. a browser retry) overwrites, so there is
  never a duplicate copy that would double a participant's trials.
- **Test and pilot files** start with `_test_` / `_pilot_`; real data files
  have no prefix. The analysis ignores every file starting with `_`.
- **Stopping collection:** first take the study link down (repository
  Settings → Pages → Unpublish, or remove the link from Prolific), then
  archive the script (Deploy → Manage deployments → Archive). If only the
  script is archived, late participants would do the task and end on the
  "Saving did not work" page.
