const RECORD_SHEET_NAME = "REKOD_PBD";
const HEADERS = [
  "id",
  "timestamp",
  "date",
  "student",
  "subject",
  "theme",
  "contentCode",
  "contentTitle",
  "contentRaw",
  "learningCode",
  "learningTitle",
  "learningRaw",
  "skill",
  "className",
  "tp",
];

function doGet(e) {
  const action = e && e.parameter && e.parameter.action;
  const output = {
    ok: true,
    action: action || "list",
    records: getRecords(),
  };
  return jsonOutput(output);
}

function doPost(e) {
  const payload = parsePayload(e);
  if (payload.action === "saveRecords") {
    upsertRecords(payload.records || []);
  }

  return jsonOutput({
    ok: true,
    action: payload.action || "saveRecords",
    records: getRecords(),
  });
}

function parsePayload(e) {
  if (!e || !e.postData || !e.postData.contents) return {};
  try {
    return JSON.parse(e.postData.contents);
  } catch (error) {
    return {};
  }
}

function getRecords() {
  const sheet = getRecordSheet();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  return sheet
    .getRange(2, 1, lastRow - 1, HEADERS.length)
    .getValues()
    .map((row) => rowToRecord(row))
    .filter((record) => record.id);
}

function upsertRecords(records) {
  if (!records.length) return;

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const sheet = getRecordSheet();
    const lastRow = sheet.getLastRow();
    const idRowMap = {};

    if (lastRow >= 2) {
      sheet
        .getRange(2, 1, lastRow - 1, 1)
        .getValues()
        .forEach((row, index) => {
          if (row[0]) idRowMap[row[0]] = index + 2;
        });
    }

    records.forEach((record) => {
      const row = recordToRow(record);
      const existingRow = idRowMap[record.id];
      if (existingRow) {
        sheet.getRange(existingRow, 1, 1, HEADERS.length).setValues([row]);
      } else {
        sheet.appendRow(row);
      }
    });
  } finally {
    lock.releaseLock();
  }
}

function getRecordSheet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(RECORD_SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(RECORD_SHEET_NAME);
  }

  const currentHeaders = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  const needsHeaders = HEADERS.some((header, index) => currentHeaders[index] !== header);
  if (needsHeaders) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.setFrozenRows(1);
  }

  return sheet;
}

function recordToRow(record) {
  return HEADERS.map((header) => record[header] || "");
}

function rowToRecord(row) {
  return HEADERS.reduce((record, header, index) => {
    record[header] = row[index] || "";
    return record;
  }, {});
}

function jsonOutput(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON,
  );
}
