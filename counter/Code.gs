// Silverfade usage counter. Paste this into a Google Sheet: Extensions > Apps
// Script, then Deploy > New deployment > Web app, run as "Me", access "Anyone".
//
// The web address it gets is public, so anything can be sent to it. Only exact,
// expected values are stored, and nothing in the sheet can be read through it.

const MAX_ROWS = 50000;

const FORMAT = {
  event: /^(Opened|Saved)$/,
  look: /^[A-Za-z][A-Za-z& ]{0,29}$|^$/,
  phone: /^(iPhone|Android|Computer)$/,
  device: /^d-[0-9a-f]{12}$/
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return reply("busy");
  try {
    const count = JSON.parse(e.postData.contents);
    const valid =
      Object.keys(FORMAT).every((key) => typeof count[key] === "string" && FORMAT[key].test(count[key])) &&
      typeof count.installed === "boolean";
    if (!valid) return reply("ignored");
    const log = getLog();
    if (log.getLastRow() >= MAX_ROWS) return reply("full");
    log.appendRow([new Date(), count.event, count.look, count.phone, count.installed ? "Yes" : "No", count.device]);
    return reply("ok");
  } catch (err) {
    return reply("ignored");
  } finally {
    lock.releaseLock();
  }
}

// Opening the web address in a browser sets up the tabs and shows this message.
function doGet() {
  getLog();
  return reply("Silverfade counter is running.");
}

function reply(text) {
  return ContentService.createTextOutput(text);
}

function getLog() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const existing = book.getSheetByName("Log");
  if (existing) return existing;
  const log = book.insertSheet("Log");
  log.appendRow(["Time", "Event", "Look", "Phone", "Installed", "Device"]);
  log.setFrozenRows(1);
  log.getRange("A2:A").setNumberFormat("yyyy-mm-dd hh:mm");
  addSummary(book);
  return log;
}

function addSummary(book) {
  const summary = book.insertSheet("Summary", 0);
  const table = (cell, query) => summary.getRange(cell).setFormula('=IFERROR(QUERY(Log!A1:F, "' + query + '", 1), "No data yet")');
  [
    ["Devices so far", "=COUNTUNIQUE(Log!F2:F)"],
    ["Active in the last 7 days", '=COUNTUNIQUEIFS(Log!F2:F, Log!A2:A, ">=" & (NOW() - 7))'],
    ["Active in the last 30 days", '=COUNTUNIQUEIFS(Log!F2:F, Log!A2:A, ">=" & (NOW() - 30))'],
    ["Times opened", '=COUNTIF(Log!B2:B, "Opened")'],
    ["Photos saved", '=COUNTIF(Log!B2:B, "Saved")'],
    ["Devices with the app installed", '=COUNTUNIQUEIFS(Log!F2:F, Log!E2:E, "Yes")'],
    ["iPhones", '=COUNTUNIQUEIFS(Log!F2:F, Log!D2:D, "iPhone")'],
    ["Android phones", '=COUNTUNIQUEIFS(Log!F2:F, Log!D2:D, "Android")']
  ].forEach(([label, formula], i) => {
    summary.getRange(i + 1, 1).setValue(label);
    summary.getRange(i + 1, 2).setFormula(formula);
  });
  table("D1", "select C, count(C) where B = 'Saved' group by C order by count(C) desc label C 'Look', count(C) 'Photos saved'");
  table("G1", "select toDate(A), count(B) where B = 'Opened' group by toDate(A) order by toDate(A) desc label toDate(A) 'Day', count(B) 'Times opened' format toDate(A) 'yyyy-mm-dd'");
  table("J1", "select F, count(B), max(A) where B = 'Opened' group by F order by count(B) desc label F 'Device', count(B) 'Times opened', max(A) 'Last opened' format max(A) 'yyyy-mm-dd hh:mm'");
  summary.setColumnWidth(1, 220);
}
