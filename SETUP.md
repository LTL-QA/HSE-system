# Safety Reporting System — Google Backend Setup

1. Create a new Google Sheet, e.g. **LANKATILES Safety Reporting Database**.
2. Open **Extensions → Apps Script**.
3. Delete the default code and paste the contents of `Code.gs`.
4. Save and run `setupSafetySystem()` once. Approve the requested Google Sheets/Drive permissions.
5. In Apps Script choose **Deploy → New deployment → Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone** (or the broadest option your company Google Workspace permits)
6. Deploy and copy the `/exec` Web App URL.
7. Open `config.js` in this web app and replace `YOUR_APPS_SCRIPT_WEB_APP_URL` with that URL.
8. Upload the complete web app folder to GitHub Pages again.

The setup function automatically creates `Reports`, `Users`, and `Config` tabs and a Google Drive folder named `Safety Reporting Attachments`.
