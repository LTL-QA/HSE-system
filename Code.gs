/**
 * LANKATILES Safety Reporting System — Google Apps Script Backend
 * Bind this script to the Google Sheet that will store the reports.
 */

const REPORTS_SHEET = 'Reports';
const USERS_SHEET = 'Users';
const CONFIG_SHEET = 'Config';
const DRIVE_FOLDER_NAME = 'Safety Reporting Attachments';

const REPORT_HEADERS = [
  'Reference No','Submitted At','Report Type','Department / Area','Shift','Reported By',
  'Specific Location / Equipment','Hazard Category','Specific Cause / Factor','Description',
  'Potential Severity','Likelihood','Risk Level','Immediate Action Status','Immediate Action Description',
  'Stopped / Corrected Immediately','Further Action Required','Corrective Action Type','Assign To',
  'Responsible Person','Target Completion Date','Action Status','Attachment URLs','Last Updated'
];

function setupSafetySystem() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, REPORTS_SHEET, REPORT_HEADERS);
  ensureSheet_(ss, USERS_SHEET, ['User ID / Email','Name','Department','Role','Active']);
  const config = ensureSheet_(ss, CONFIG_SHEET, ['Setting','Value']);

  const folder = getOrCreateAttachmentFolder_();
  const settings = [
    ['Attachment Folder ID', folder.getId()],
    ['Attachment Folder Name', folder.getName()],
    ['System Name', 'LANKATILES Safety Reporting System']
  ];
  if (config.getLastRow() === 1) config.getRange(2, 1, settings.length, 2).setValues(settings);

  SpreadsheetApp.getUi().alert('Safety Reporting System setup complete. Deploy this Apps Script as a Web App with access set to Anyone.');
}

function doGet(e) {
  const action = String((e && e.parameter && e.parameter.action) || 'health').toLowerCase();
  let result;
  try {
    if (action === 'dashboard') result = getDashboardData_();
    else if (action === 'reports') result = getReports_();
    else result = { ok: true, service: 'Safety Reporting System', time: new Date().toISOString() };
  } catch (err) {
    result = { ok: false, error: err.message };
  }
  return output_(result, e && e.parameter ? e.parameter.callback : '');
}

function doPost(e) {
  try {
    const raw = (e && e.parameter && e.parameter.payload) || (e && e.postData && e.postData.contents) || '{}';
    const payload = JSON.parse(raw);
    const result = saveReport_(payload);
    return json_(result);
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

function saveReport_(p) {
  validateReport_(p);
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ensureSheet_(ss, REPORTS_SHEET, REPORT_HEADERS);
    const ref = nextReference_(sheet, p.reportType);
    const attachments = saveAttachments_(p.attachments || [], ref);
    const now = new Date();
    const further = clean_(p.furtherAction);
    const actionStatus = further === 'Yes' ? 'Open' : 'Closed';

    const row = [
      ref, now, clean_(p.reportType), clean_(p.department), clean_(p.shift), clean_(p.reportedBy),
      clean_(p.location), clean_(p.hazardCategory), clean_(p.specificCause), clean_(p.description),
      clean_(p.severity), clean_(p.likelihood), clean_(p.riskLevel), clean_(p.immediateActionStatus),
      clean_(p.immediateActionDescription), clean_(p.stoppedImmediately), further,
      clean_(p.correctiveActionType), clean_(p.assignTo), clean_(p.responsiblePerson),
      clean_(p.targetCompletionDate), actionStatus, attachments.join('\n'), now
    ];
    sheet.appendRow(row);
    return { ok: true, referenceNo: ref, attachmentCount: attachments.length };
  } finally {
    lock.releaseLock();
  }
}

function validateReport_(p) {
  const required = ['reportType','department','shift','reportedBy','hazardCategory','specificCause','description','severity','likelihood','riskLevel'];
  required.forEach(k => { if (!String(p[k] || '').trim()) throw new Error('Missing required field: ' + k); });
  if (!['Near Miss','Unsafe Act','Unsafe Condition'].includes(p.reportType)) throw new Error('Invalid report type.');
  if ((p.attachments || []).length > 3) throw new Error('Maximum 3 attachments are allowed.');
}

function nextReference_(sheet, reportType) {
  const prefixMap = { 'Near Miss': 'NM', 'Unsafe Act': 'UA', 'Unsafe Condition': 'UC' };
  const prefix = prefixMap[reportType];
  if (!prefix) throw new Error('Unknown report type.');
  const year = new Date().getFullYear();
  const lastRow = sheet.getLastRow();
  let max = 0;
  if (lastRow > 1) {
    const refs = sheet.getRange(2, 1, lastRow - 1, 1).getDisplayValues().flat();
    const rx = new RegExp('^' + prefix + '-' + year + '-(\\d{6})$');
    refs.forEach(ref => { const m = String(ref).match(rx); if (m) max = Math.max(max, Number(m[1])); });
  }
  return prefix + '-' + year + '-' + String(max + 1).padStart(6, '0');
}

function saveAttachments_(items, ref) {
  if (!items.length) return [];
  const folder = getOrCreateAttachmentFolder_();
  return items.map((item, i) => {
    const name = clean_(item.name) || ('photo-' + (i + 1) + '.jpg');
    const mime = clean_(item.type) || 'image/jpeg';
    const data = String(item.data || '').replace(/^data:[^;]+;base64,/, '');
    if (!data) throw new Error('Attachment data is empty.');
    const bytes = Utilities.base64Decode(data);
    const safeName = ref + '-' + (i + 1) + '-' + name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const file = folder.createFile(Utilities.newBlob(bytes, mime, safeName));
    return file.getUrl();
  });
}

function getDashboardData_() {
  const rows = reportObjects_();
  const counts = { total: rows.length, nearMiss: 0, unsafeAct: 0, unsafeCondition: 0, open: 0, overdue: 0 };
  const byRisk = {}, byDepartment = {}, byType = {};
  const today = new Date(); today.setHours(0,0,0,0);

  rows.forEach(r => {
    byType[r.reportType] = (byType[r.reportType] || 0) + 1;
    byRisk[r.riskLevel] = (byRisk[r.riskLevel] || 0) + 1;
    byDepartment[r.department] = (byDepartment[r.department] || 0) + 1;
    if (r.reportType === 'Near Miss') counts.nearMiss++;
    if (r.reportType === 'Unsafe Act') counts.unsafeAct++;
    if (r.reportType === 'Unsafe Condition') counts.unsafeCondition++;
    if (r.actionStatus === 'Open' || r.actionStatus === 'In Progress') counts.open++;
    if (r.targetCompletionDate && (r.actionStatus === 'Open' || r.actionStatus === 'In Progress')) {
      const d = new Date(r.targetCompletionDate); d.setHours(0,0,0,0);
      if (!isNaN(d) && d < today) counts.overdue++;
    }
  });

  return { ok: true, counts, byRisk, byDepartment, byType, recent: rows.slice(-20).reverse() };
}

function getReports_() { return { ok: true, reports: reportObjects_().reverse() }; }

function reportObjects_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(REPORTS_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, REPORT_HEADERS.length).getValues();
  return values.map(r => ({
    referenceNo: r[0], submittedAt: iso_(r[1]), reportType: r[2], department: r[3], shift: r[4], reportedBy: r[5],
    location: r[6], hazardCategory: r[7], specificCause: r[8], description: r[9], severity: r[10], likelihood: r[11],
    riskLevel: r[12], immediateActionStatus: r[13], immediateActionDescription: r[14], stoppedImmediately: r[15],
    furtherAction: r[16], correctiveActionType: r[17], assignTo: r[18], responsiblePerson: r[19],
    targetCompletionDate: formatDate_(r[20]), actionStatus: r[21], attachmentUrls: String(r[22] || '').split('\n').filter(Boolean)
  }));
}

function ensureSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1,1,1,headers.length).setValues([headers]);
    sh.getRange(1,1,1,headers.length).setFontWeight('bold').setBackground('#FF1F53').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}

function getOrCreateAttachmentFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('ATTACHMENT_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (_) {} }
  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(DRIVE_FOLDER_NAME);
  props.setProperty('ATTACHMENT_FOLDER_ID', folder.getId());
  return folder;
}

function clean_(v) { return String(v == null ? '' : v).trim(); }
function iso_(v) { return v instanceof Date ? v.toISOString() : clean_(v); }
function formatDate_(v) { return v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd') : clean_(v); }
function json_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function output_(obj, callback) {
  if (callback && /^[A-Za-z_$][0-9A-Za-z_$\.]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + JSON.stringify(obj) + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return json_(obj);
}
