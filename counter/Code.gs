// Silverfade usage counter. Paste this into a Google Sheet: Extensions > Apps
// Script, then Deploy > New deployment > Web app, run as "Me", access "Anyone".
//
// The web address it gets is public, so anything can be sent to it. Only exact,
// expected values are stored, and nothing in the sheet can be read through it.

const MAX_ROWS = 50000;
const HEADERS = [
  "Time", "Event", "Look", "Phone", "Installed", "Device",
  "Country", "Strength", "Saturation", "Other changes", "Problem"
];

const REQUIRED = {
  event: /^(Opened|Tried|Saved|Could not open|Save failed)$/,
  look: /^[A-Za-z][A-Za-z& ]{0,29}$|^$/,
  phone: /^(iPhone|Android|Computer)$/,
  device: /^d-[0-9a-f]{12}$/
};
const OPTIONAL = {
  country: /^[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F&'\u2019.,() -]{0,49}$|^$/,
  problem: /^[A-Za-z][A-Za-z0-9.+\/ -]{0,59}$|^$/
};

// Slider names in the app's order: [key, label, lowest, highest, normal].
const SETTINGS = [
  ["strength", "Strength", 0, 100, 100],
  ["saturation", "Saturation", -100, 100, 0],
  ["softness", "Softness", 0, 100, 0],
  ["glow", "Glow", 0, 100, 0],
  ["aberration", "Aberration", 0, 100, 0],
  ["leaks", "Light Leaks", 0, 100, 0],
  ["darks", "Darks", 0, 100, 0],
  ["mids", "Mids", 0, 100, 50],
  ["highs", "Highs", 0, 100, 100]
];
const ERAS = ["70s", "80s", "90s", "00s", "Now"];

const matches = (value, format) => typeof value === "string" && format.test(value);

function isValid(count) {
  const { settings } = count;
  return (
    Object.keys(REQUIRED).every((key) => matches(count[key], REQUIRED[key])) &&
    Object.keys(OPTIONAL).every((key) => count[key] === undefined || matches(count[key], OPTIONAL[key])) &&
    typeof count.installed === "boolean" &&
    (!settings ||
      (ERAS.includes(settings.era) &&
        SETTINGS.every(([key, , low, high]) => Number.isInteger(settings[key]) && settings[key] >= low && settings[key] <= high)))
  );
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return reply("busy");
  try {
    const count = JSON.parse(e.postData.contents);
    if (!isValid(count)) return reply("ignored");
    const log = getLog();
    if (log.getLastRow() >= MAX_ROWS) return reply("full");
    const { settings } = count;
    const others = settings
      ? SETTINGS.slice(2)
          .filter(([key, , , , normal]) => settings[key] !== normal)
          .map(([key, label]) => label + " " + settings[key])
          .concat(settings.era === "Now" ? [] : ["Era " + settings.era])
          .join(", ")
      : "";
    log.appendRow([
      new Date(), count.event, count.look, count.phone, count.installed ? "Yes" : "No", count.device,
      count.country || "", settings ? settings.strength : "", settings ? settings.saturation : "", others, count.problem || ""
    ]);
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
  return reply("Silverfade counter is running (version 2).");
}

function reply(text) {
  return ContentService.createTextOutput(text);
}

// Creates whatever is missing, and leaves existing tabs and rows alone.
function getLog() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let log = book.getSheetByName("Log");
  if (!log) {
    log = book.insertSheet("Log");
    log.setFrozenRows(1);
    log.getRange("A2:A").setNumberFormat("yyyy-mm-dd hh:mm");
  }
  const missing = HEADERS.length - log.getMaxColumns();
  if (missing > 0) log.insertColumnsAfter(log.getMaxColumns(), missing);
  if (log.getRange("K1").getValue() !== "Problem") {
    log.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  if (!book.getSheetByName("Summary")) addSummary(book);
  if (!book.getSheetByName("Details")) addDetails(book);
  return log;
}

function addDetails(book) {
  const details = book.insertSheet("Details");
  const table = (cell, title, formula) => {
    details.getRange(cell + "1").setValue(title).setFontWeight("bold");
    details.getRange(cell + "2").setFormula("=IFERROR(" + formula + ', "No data yet")');
  };
  const query = (sql) => 'QUERY(Log!A1:K, "' + sql + '", 1)';
  table("A", "Devices by country",
    "QUERY(UNIQUE(FILTER(Log!F2:G, Log!G2:G <> \"\")), \"select Col2, count(Col1) group by Col2 order by count(Col1) desc label Col2 'Country', count(Col1) 'Devices'\", 0)");
  table("D", "Looks tried and saved",
    query("select C, count(A) where B = 'Tried' or B = 'Saved' group by C pivot B"));
  table("H", "Average settings on saved photos",
    query("select C, count(A), avg(H), avg(I) where B = 'Saved' and H is not null group by C order by count(A) desc label C 'Look', count(A) 'Saved', avg(H) 'Strength', avg(I) 'Saturation' format avg(H) '0', avg(I) '0'"));
  table("M", "Problems, newest first",
    query("select A, B, K, D where B = 'Could not open' or B = 'Save failed' order by A desc limit 100 label A 'Time', B 'What happened', K 'File type or error', D 'Phone' format A 'yyyy-mm-dd hh:mm'"));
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
