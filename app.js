const SHEET_URLS = {
  students:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vRCoYn60xuuHBqIO5lhYbVavc6rpvO98kKMkmg1WtgwiGLXMJVLD8HFXa3UQ0hwrga_wYPr4dkTv4AJ/pub?gid=1626540029&single=true&output=csv",
  standards:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vRCoYn60xuuHBqIO5lhYbVavc6rpvO98kKMkmg1WtgwiGLXMJVLD8HFXa3UQ0hwrga_wYPr4dkTv4AJ/pub?gid=0&single=true&output=csv",
  skills:
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vRCoYn60xuuHBqIO5lhYbVavc6rpvO98kKMkmg1WtgwiGLXMJVLD8HFXa3UQ0hwrga_wYPr4dkTv4AJ/pub?gid=429299684&single=true&output=csv",
};

const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxbrUGEFkp0ME8vAP4mBAo2D0tHgCcnwxiQOaCMkNiw9ojVTSIY_LsDsBa1g3rYOIHOdw/exec";
const STORAGE_KEY = "perekodan-pbd-records";
let records = [];
let currentSelections = {};
let appData = {
  classes: {},
  subjects: [],
  skills: [],
};

const el = {
  saveStatus: document.querySelector("#saveStatus"),
  tabs: document.querySelectorAll(".tab-button"),
  recordTab: document.querySelector("#recordTab"),
  dashboardTab: document.querySelector("#dashboardTab"),
  recordForm: document.querySelector("#recordForm"),
  recordDate: document.querySelector("#recordDate"),
  subjectSelect: document.querySelector("#subjectSelect"),
  contentSelect: document.querySelector("#contentSelect"),
  skillSelect: document.querySelector("#skillSelect"),
  classSelect: document.querySelector("#classSelect"),
  learningCheckboxes: document.querySelector("#learningCheckboxes"),
  studentRows: document.querySelector("#studentRows"),
  recordSummary: document.querySelector("#recordSummary"),
  filterClass: document.querySelector("#filterClass"),
  filterSubject: document.querySelector("#filterSubject"),
  filterContent: document.querySelector("#filterContent"),
  filterLearning: document.querySelector("#filterLearning"),
  filterStart: document.querySelector("#filterStart"),
  filterEnd: document.querySelector("#filterEnd"),
  resetFilters: document.querySelector("#resetFilters"),
  analysisHead: document.querySelector("#analysisHead"),
  analysisBody: document.querySelector("#analysisBody"),
  statusModal: document.querySelector("#statusModal"),
  statusLoader: document.querySelector("#statusLoader"),
  statusTitle: document.querySelector("#statusTitle"),
  statusMessage: document.querySelector("#statusMessage"),
  statusClose: document.querySelector("#statusClose"),
};

async function init() {
  el.recordDate.value = getTodayMalaysia();
  bindEvents();
  setStatus("Memuat naik data daripada Google Sheet...", false);
  await loadSheetData();
  await loadRecordData();
  populateSubjectOptions();
  populateClassOptions();
  syncDependentFields();
  renderStudents();
  renderFilters();
  renderDashboard();
}

function bindEvents() {
  el.tabs.forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  el.subjectSelect.addEventListener("change", () => {
    syncDependentFields();
    currentSelections = {};
    renderStudents();
  });

  el.contentSelect.addEventListener("change", () => {
    syncDependentFields();
    currentSelections = {};
    renderStudents();
  });

  el.classSelect.addEventListener("change", () => {
    currentSelections = {};
    renderStudents();
  });

  document.querySelectorAll("[data-bulk-tp]").forEach((button) => {
    button.addEventListener("click", () => applyBulkTp(button.dataset.bulkTp));
  });

  el.recordForm.addEventListener("submit", saveRecordBatch);

  [el.filterClass, el.filterSubject, el.filterContent, el.filterLearning, el.filterStart, el.filterEnd].forEach((field) => {
    field.addEventListener("input", renderDashboard);
  });

  el.resetFilters.addEventListener("click", () => {
    el.filterClass.value = "all";
    el.filterSubject.value = "all";
    el.filterContent.value = "all";
    el.filterLearning.value = "all";
    el.filterStart.value = "";
    el.filterEnd.value = "";
    renderDashboard();
  });

  el.statusClose.addEventListener("click", hideStatusPopup);
}

async function loadSheetData() {
  try {
    const [studentCsv, standardCsv, skillCsv] = await Promise.all([
      fetchCsv(SHEET_URLS.students),
      fetchCsv(SHEET_URLS.standards),
      fetchCsv(SHEET_URLS.skills),
    ]);

    appData = {
      classes: buildClasses(studentCsv),
      subjects: buildSubjects(standardCsv),
      skills: buildSkills(skillCsv),
    };

    if (!Object.keys(appData.classes).length || !appData.subjects.length || !appData.skills.length) {
      throw new Error("Data Google Sheet tidak lengkap.");
    }

    setStatus("Data Google Sheet berjaya dimuat naik.", false);
  } catch (error) {
    console.error(error);
    appData = { classes: {}, subjects: [], skills: [] };
    setStatus("Data Google Sheet gagal dimuat naik. Semak pautan publish CSV.", true);
  }
}

async function loadRecordData() {
  if (!APPS_SCRIPT_URL) {
    records = normalizeRecords(loadLocalRecords());
    return;
  }

  try {
    const response = await fetch(`${APPS_SCRIPT_URL}?action=list&ts=${Date.now()}`, {
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Rekod gagal dimuat: ${response.status}`);

    const payload = await response.json();
    records = normalizeRecords(Array.isArray(payload.records) ? payload.records : []);
    saveLocalRecords();
    setStatus("Rekod Google Sheet berjaya dimuat naik.", false);
  } catch (error) {
    console.error(error);
    records = normalizeRecords(loadLocalRecords());
    setStatus("Rekod Google Sheet gagal dimuat. Paparan menggunakan salinan setempat.", true);
  }
}

async function fetchCsv(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`CSV gagal dimuat: ${response.status}`);
  return parseCsv(await response.text());
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && inQuotes && next === '"') {
      value += '"';
      index += 1;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      row.push(value.trim());
      value = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(value.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function withoutHeader(rows, headerLabels) {
  const first = rows[0] || [];
  const hasHeader = headerLabels.every((label, index) => normalize(first[index]) === normalize(label));
  return hasHeader ? rows.slice(1) : rows;
}

function buildClasses(rows) {
  const classes = {};
  withoutHeader(rows, ["KELAS", "NAMA MURID"]).forEach(([className, student]) => {
    if (!className || !student) return;
    if (!classes[className]) classes[className] = [];
    if (!classes[className].includes(student)) classes[className].push(student);
  });
  return classes;
}

function buildSubjects(rows) {
  const subjects = new Map();
  withoutHeader(rows, ["SUBJEK", "STANDARD KANDUNGAN", "STANDARD PEMBELAJARAN"]).forEach(
    ([subjectName, contentText, learningText]) => {
      if (!subjectName || !contentText || !learningText) return;
      if (!subjects.has(subjectName)) {
        subjects.set(subjectName, { name: subjectName, contents: new Map() });
      }

      const subject = subjects.get(subjectName);
      if (!subject.contents.has(contentText)) {
        const contentParts = splitStandardText(contentText);
        subject.contents.set(contentText, {
          id: `${subjectName}|${contentText}`,
          raw: contentText,
          code: contentParts.code,
          title: contentParts.title,
          learning: new Map(),
        });
      }

      const learningParts = splitStandardText(learningText);
      subject.contents.get(contentText).learning.set(learningText, {
        raw: learningText,
        code: learningParts.code,
        title: learningParts.title,
      });
    },
  );

  return [...subjects.values()].map((subject) => ({
    ...subject,
    contents: [...subject.contents.values()].map((content) => ({
      ...content,
      learning: [...content.learning.values()],
    })),
  }));
}

function buildSkills(rows) {
  return unique(withoutHeader(rows, ["KEMAHIRAN"]).map(([skill]) => skill).filter(Boolean));
}

function populateSubjectOptions() {
  el.subjectSelect.innerHTML = appData.subjects.length
    ? appData.subjects.map((subject) => `<option value="${escapeAttr(subject.name)}">${escapeHtml(subject.name)}</option>`).join("")
    : '<option value="">Tiada data subjek</option>';
}

function populateClassOptions() {
  el.classSelect.innerHTML =
    '<option value="">Pilih kelas</option>' +
    Object.keys(appData.classes)
      .map((className) => `<option value="${escapeAttr(className)}">${escapeHtml(className)}</option>`)
      .join("");
}

function syncDependentFields() {
  const previousContent = el.contentSelect.value;
  const contents = getSubjectContents();
  el.contentSelect.innerHTML = contents.length
    ? contents.map((content) => `<option value="${escapeAttr(content.id)}">${escapeHtml(content.raw)}</option>`).join("")
    : '<option value="">Tiada Standard Kandungan</option>';
  if (previousContent && contents.some((content) => content.id === previousContent)) {
    el.contentSelect.value = previousContent;
  }

  const content = getSelectedContent();
  el.skillSelect.innerHTML = appData.skills.length
    ? appData.skills.map((skill) => `<option value="${escapeAttr(skill)}">${escapeHtml(skill)}</option>`).join("")
    : '<option value="">Tiada kemahiran</option>';

  el.learningCheckboxes.innerHTML = content?.learning?.length
    ? content.learning
    .map(
      (item, index) => `
        <label class="check-card">
          <input type="checkbox" value="${escapeAttr(item.raw)}" ${index === 0 ? "checked" : ""} />
          <span><strong>${escapeHtml(item.code)}</strong><small>${escapeHtml(item.title)}</small></span>
        </label>
      `,
    )
    .join("")
    : '<p class="empty-state">Tiada Standard Pembelajaran untuk pilihan ini.</p>';
}

function getSelectedSubject() {
  return appData.subjects.find((subject) => subject.name === el.subjectSelect.value) || appData.subjects[0];
}

function getSubjectContents() {
  return getSelectedSubject()?.contents || [];
}

function getSelectedContent() {
  return getSubjectContents().find((content) => content.id === el.contentSelect.value) || getSubjectContents()[0];
}

function getSelectedLearning() {
  const content = getSelectedContent();
  const checked = [...el.learningCheckboxes.querySelectorAll("input:checked")].map((input) => input.value);
  return content?.learning?.filter((item) => checked.includes(item.raw)) || [];
}

function renderStudents() {
  const className = el.classSelect.value;
  const students = appData.classes[className] || [];

  if (!students.length) {
    el.studentRows.innerHTML = '<tr><td colspan="9" class="empty-state">Pilih kelas untuk memaparkan senarai murid.</td></tr>';
    updateRecordSummary();
    return;
  }

  el.studentRows.innerHTML = students
    .map(
      (name, index) => `
        <tr>
          <td>${index + 1}</td>
          <td class="student-name">${escapeHtml(name)}</td>
          <td colspan="7">
            <div class="tp-options" data-student="${escapeAttr(name)}">
              ${["1", "2", "3", "4", "5", "6", "TD"]
                .map((tp) => `<button type="button" class="tp-button ${tp === "TD" ? "td" : ""}" data-tp="${tp}">${tp === "TD" ? "TD" : `TP ${tp}`}</button>`)
                .join("")}
            </div>
          </td>
        </tr>
      `,
    )
    .join("");

  el.studentRows.querySelectorAll(".tp-button").forEach((button) => {
    button.addEventListener("click", () => {
      const student = button.closest(".tp-options").dataset.student;
      currentSelections[student] = button.dataset.tp;
      renderTpSelection(student);
      updateRecordSummary();
    });
  });

  updateRecordSummary();
}

function renderTpSelection(student) {
  const row = el.studentRows.querySelector(`[data-student="${CSS.escape(student)}"]`);
  row.querySelectorAll(".tp-button").forEach((button) => {
    button.classList.toggle("selected", button.dataset.tp === currentSelections[student]);
  });
}

function applyBulkTp(tp) {
  const students = appData.classes[el.classSelect.value] || [];
  students.forEach((student) => {
    currentSelections[student] = tp;
    renderTpSelection(student);
  });
  updateRecordSummary();
}

function updateRecordSummary() {
  const students = appData.classes[el.classSelect.value] || [];
  const selected = students.filter((student) => currentSelections[student]).length;
  el.recordSummary.textContent = students.length
    ? `${selected}/${students.length} murid telah ditetapkan TP.`
    : "Tiada murid dipilih.";
}

async function saveRecordBatch(event) {
  event.preventDefault();
  const learning = getSelectedLearning();
  const students = appData.classes[el.classSelect.value] || [];

  if (!students.length || !learning.length) {
    setStatus("Sila pilih kelas dan sekurang-kurangnya satu Standard Pembelajaran.", true);
    showStatusPopup("error", "Tidak Dapat Menyimpan", "Sila pilih kelas dan sekurang-kurangnya satu Standard Pembelajaran.");
    return;
  }

  const missing = students.filter((student) => !currentSelections[student]);
  if (missing.length) {
    setStatus("Lengkapkan TP atau TD untuk semua murid sebelum menyimpan.", true);
    showStatusPopup("error", "Tidak Dapat Menyimpan", "Lengkapkan TP atau TD untuk semua murid sebelum menyimpan.");
    return;
  }

  const content = getSelectedContent();
  const timestamp = new Date().toISOString();
  const nextRecords = [];

  students.forEach((student) => {
    learning.forEach((standard) => {
      nextRecords.push({
        id: `${el.classSelect.value}|${student}|${el.subjectSelect.value}|${content.raw}|${standard.raw}`,
        timestamp,
        date: el.recordDate.value,
        student,
        subject: el.subjectSelect.value,
        theme: el.subjectSelect.value,
        contentCode: content.code,
        contentTitle: content.title,
        contentRaw: content.raw,
        learningCode: standard.code,
        learningTitle: standard.title,
        learningRaw: standard.raw,
        skill: el.skillSelect.value,
        className: el.classSelect.value,
        tp: currentSelections[student],
      });
    });
  });

  setStatus("Menyimpan rekod...", false);
  showStatusPopup("loading", "Menyimpan Rekod", `${nextRecords.length} rekod sedang dihantar ke Google Sheet.`);
  const saved = await saveRecordBatchToStore(nextRecords);
  if (!saved) {
    showStatusPopup("error", "Simpanan Gagal", "Rekod gagal disimpan ke Google Sheet. Semak sambungan dan akses Apps Script.");
    return;
  }

  currentSelections = {};
  renderStudents();
  renderFilters();
  renderDashboard();
  setStatus("Rekod berjaya disimpan dan dikemaskini.", false);
  showStatusPopup("success", "Rekod Berjaya Disimpan", `${nextRecords.length} rekod telah disimpan dan dashboard dikemaskini.`);
}

async function saveRecordBatchToStore(nextRecords) {
  if (!APPS_SCRIPT_URL) {
    mergeRecords(nextRecords);
    saveLocalRecords();
    return true;
  }

  try {
    await fetch(APPS_SCRIPT_URL, {
      body: JSON.stringify({
        action: "saveRecords",
        records: nextRecords,
      }),
      method: "POST",
      mode: "no-cors",
    });
    mergeRecords(nextRecords);
    saveLocalRecords();
    return true;
  } catch (error) {
    console.error(error);
    setStatus("Rekod gagal disimpan ke Google Sheet. Semak URL Apps Script dan akses Web App.", true);
    return false;
  }
}

function mergeRecords(nextRecords) {
  normalizeRecords(nextRecords).forEach((nextRecord) => {
    const existingIndex = records.findIndex((record) => record.id === nextRecord.id);
    if (existingIndex >= 0) {
      records[existingIndex] = nextRecord;
    } else {
      records.push(nextRecord);
    }
  });
}

function setStatus(message, isError) {
  el.saveStatus.textContent = message;
  el.saveStatus.style.borderColor = isError ? "#fecdd3" : "#b9d6de";
  el.saveStatus.style.background = isError ? "#fff1f2" : "#e8f3f6";
  el.saveStatus.style.color = isError ? "#9f1239" : "#0f4657";
}

function showStatusPopup(type, title, message) {
  el.statusModal.hidden = false;
  el.statusModal.dataset.type = type;
  el.statusTitle.textContent = title;
  el.statusMessage.textContent = message;
  el.statusLoader.hidden = type !== "loading";
  el.statusClose.hidden = type === "loading";
}

function hideStatusPopup() {
  el.statusModal.hidden = true;
}

function switchTab(tab) {
  el.tabs.forEach((button) => button.classList.toggle("active", button.dataset.tab === tab));
  el.recordTab.classList.toggle("active", tab === "record");
  el.dashboardTab.classList.toggle("active", tab === "dashboard");
  if (tab === "dashboard") {
    loadRecordData().then(() => {
      renderFilters();
      renderDashboard();
    });
  }
}

function renderFilters() {
  const selected = {
    className: el.filterClass.value || "all",
    subject: el.filterSubject.value || "all",
    content: el.filterContent.value || "all",
    learning: el.filterLearning.value || "all",
  };
  const classes = unique(records.map((record) => record.className)).sort(naturalSort);
  const subjects = unique(records.map(getRecordSubject)).sort(naturalSort);
  const contents = unique(
    records.map((record) => `${getRecordSubject(record)}|${record.contentRaw || `${record.contentCode} ${record.contentTitle}`}`),
  ).sort(naturalSort);
  const learning = unique(records.map((record) => `${record.learningCode}|${record.learningTitle}`));

  el.filterClass.innerHTML = buildOptionHtml("Semua Kelas", classes.map((className) => [className, className]));
  el.filterSubject.innerHTML = buildOptionHtml("Semua Subjek", subjects.map((subject) => [subject, subject]));
  el.filterContent.innerHTML = buildOptionHtml(
    "Semua Standard Kandungan",
    contents.map((value) => {
      const [subject, content] = value.split("|");
      return [value, `${content} (${subject})`];
    }),
  );
  el.filterLearning.innerHTML =
    '<option value="all">Semua Standard Pembelajaran</option>' +
    learning
      .map((value) => {
        const [code, title] = value.split("|");
        return `<option value="${code}">${code} ${title}</option>`;
      })
      .join("");

  restoreFilterValue(el.filterClass, selected.className);
  restoreFilterValue(el.filterSubject, selected.subject);
  restoreFilterValue(el.filterContent, selected.content);
  restoreFilterValue(el.filterLearning, selected.learning);
}

function renderDashboard() {
  const filtered = getFilteredRecords();
  const learningColumns = getLearningColumns(filtered);
  const rows = groupByStudentAndContent(filtered);

  if (!filtered.length) {
    el.analysisHead.innerHTML = "";
    el.analysisBody.innerHTML = '<tr><td class="empty-state">Belum ada rekod untuk tapisan semasa.</td></tr>';
    return;
  }

  el.analysisHead.innerHTML = `
    <tr>
      <th>Nama Murid</th>
      <th>Kelas</th>
      <th>Standard Kandungan</th>
      ${learningColumns
        .map((column) => `<th class="sp-header">${column.code}<small>${column.skill}</small></th>`)
        .join("")}
      <th>Purata TP</th>
    </tr>
  `;

  el.analysisBody.innerHTML = rows
    .map(({ student, className, contentLabel, standardsByCode }) => {
      const numericTp = learningColumns
        .map((column) => standardsByCode[column.code]?.tp)
        .filter((tp) => tp && tp !== "TD")
        .map(Number);
      return `
        <tr>
          <td><strong>${student}</strong></td>
          <td>${className}</td>
          <td class="standard-cell">${contentLabel}</td>
          ${learningColumns.map((column) => renderTpCell(standardsByCode[column.code])).join("")}
          <td class="average-cell">${formatAverage(average(numericTp))}</td>
        </tr>
      `;
    })
    .join("");
}

function getFilteredRecords() {
  return records.filter((record) => {
    const recordSubject = getRecordSubject(record);
    const recordContent = `${recordSubject}|${record.contentRaw || `${record.contentCode} ${record.contentTitle}`}`;
    if (el.filterClass.value !== "all" && record.className !== el.filterClass.value) return false;
    if (el.filterSubject.value !== "all" && recordSubject !== el.filterSubject.value) return false;
    if (el.filterContent.value !== "all" && recordContent !== el.filterContent.value) return false;
    if (el.filterLearning.value !== "all" && record.learningCode !== el.filterLearning.value) return false;
    if (el.filterStart.value && record.date < el.filterStart.value) return false;
    if (el.filterEnd.value && record.date > el.filterEnd.value) return false;
    return true;
  });
}

function groupByStudentAndContent(source) {
  const grouped = new Map();
  source.forEach((record) => {
    const key = `${record.student}|${record.className}|${record.contentCode}`;
    if (!grouped.has(key)) {
      grouped.set(key, {
        student: record.student,
        className: record.className,
        contentLabel: `<strong>${record.contentCode} ${record.contentTitle}</strong><small>${record.skill}</small>`,
        standardsByCode: {},
      });
    }
    grouped.get(key).standardsByCode[record.learningCode] = record;
  });
  return [...grouped.values()].sort(
    (a, b) => a.student.localeCompare(b.student) || a.contentLabel.localeCompare(b.contentLabel),
  );
}

function getLearningColumns(source) {
  const columns = new Map();
  source.forEach((record) => {
    if (!columns.has(record.learningCode)) {
      columns.set(record.learningCode, {
        code: record.learningCode,
        skill: record.skill,
      });
    }
  });
  return [...columns.values()].sort((a, b) => naturalSort(a.code, b.code));
}

function renderTpCell(record) {
  if (!record) return '<td class="tp-cell">-</td>';
  const markClass = record.tp === "TD" ? "td-mark" : "";
  return `
    <td class="tp-cell ${markClass}">
      ${record.tp === "TD" ? "TD" : `TP ${record.tp}`}
      <span class="tp-date">${formatShortDate(record.date)}</span>
    </td>
  `;
}

function printReport() {
  const source = document.querySelector(".print-content");
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("Popup cetakan disekat. Sila benarkan popup untuk mencetak laporan.");
    return;
  }

  printWindow.document.write(`
    <!doctype html>
    <html lang="ms">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Laporan PEREKODAN PBD</title>
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 0;
            background: #f4f6f8;
            color: #18212f;
            font-family: Arial, Helvetica, sans-serif;
            line-height: 1.45;
          }
          .print-page {
            width: 210mm;
            min-height: 297mm;
            margin: 0 auto;
            background: #ffffff;
            padding: 18mm;
          }
          .mb-4 { margin-bottom: 1rem; }
          .text-center { text-align: center; }
          .grid { display: grid; gap: 14px; }
          .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .report-heading, .summary-grid { display: grid; gap: 14px; grid-template-columns: 1fr auto; }
          .summary-grid { grid-template-columns: 2fr 1fr; margin-bottom: 16px; }
          .eyebrow { color: #155e75; font-size: 11px; font-weight: 700; margin: 0 0 4px; text-transform: uppercase; }
          h2 { font-size: 26px; margin: 0; }
          h3 { font-size: 15px; margin: 0 0 8px; }
          article, .report-meta div { border: 1px solid #d8dee8; border-radius: 6px; padding: 10px; }
          .report-meta { display: grid; gap: 10px; grid-template-columns: repeat(2, 120px); }
          dt { color: #657084; font-size: 11px; font-weight: 700; }
          dd { font-size: 22px; font-weight: 800; margin: 2px 0 0; }
          table { border-collapse: collapse; width: 100%; }
          th, td { border: 1px solid #d8dee8; padding: 7px; text-align: left; vertical-align: top; }
          th { background: #edf2f5; font-size: 11px; }
          small, .tp-date { color: #657084; display: block; font-size: 10px; margin-top: 2px; }
          .tp-cell, .average-cell { font-weight: 800; text-align: center; }
          .summary-bars { display: grid; gap: 7px; }
          .bar-row { align-items: center; display: grid; gap: 8px; grid-template-columns: 46px 1fr 32px; }
          .bar-track { background: #edf2f5; border-radius: 999px; height: 8px; overflow: hidden; }
          .bar-fill { background: #b45309; height: 100%; }
          .large-number { color: #155e75; font-size: 34px; font-weight: 800; margin: 0; }
          @media print {
            @page { size: A4; margin: 0; }
            body { background: #ffffff; }
            .print-page { margin: 0; width: 210mm; min-height: 297mm; box-shadow: none; }
            .grid-cols-2, .summary-grid, .report-heading { grid-template-columns: 1fr; }
            th, td { break-inside: avoid; }
          }
          @media (max-width: 720px) {
            .print-page { width: 100%; min-height: auto; padding: 18px; }
            .grid-cols-2, .summary-grid, .report-heading, .report-meta { grid-template-columns: 1fr; }
          }
        </style>
      </head>
      <body>
        <main class="print-page print-content mb-4">
          ${source.innerHTML}
        </main>
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

function saveLocalRecords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

function loadLocalRecords() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function buildOptionHtml(allLabel, options) {
  return (
    `<option value="all">${escapeHtml(allLabel)}</option>` +
    options.map(([value, label]) => `<option value="${escapeAttr(value)}">${escapeHtml(label)}</option>`).join("")
  );
}

function restoreFilterValue(select, value) {
  select.value = [...select.options].some((option) => option.value === value) ? value : "all";
}

function getRecordSubject(record) {
  return record.subject || record.theme || "Tanpa Subjek";
}

function normalizeRecords(source) {
  return source.map((record) => ({
    ...record,
    contentCode: String(record.contentCode || ""),
    date: normalizeRecordDate(record.date),
    learningCode: String(record.learningCode || ""),
    tp: String(record.tp || ""),
  }));
}

function normalizeRecordDate(value) {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Kuala_Lumpur",
    year: "numeric",
  }).format(date);
}

function normalize(value) {
  return String(value || "")
    .trim()
    .toUpperCase();
}

function splitStandardText(value) {
  const text = String(value || "").trim();
  const match = text.match(/^(\d+(?:\.\d+)*)(?:\s+(.+))?$/);
  return {
    code: match ? match[1] : text,
    title: match && match[2] ? match[2] : text,
  };
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}

function average(values) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function formatAverage(value) {
  return value ? value.toFixed(2) : "-";
}

function formatShortDate(value) {
  const date = new Date(`${value}T00:00:00`);
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

function getTodayMalaysia() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Kuala_Lumpur",
    year: "numeric",
  })
    .formatToParts(new Date())
    .reduce((result, part) => {
      result[part.type] = part.value;
      return result;
    }, {});

  return `${parts.year}-${parts.month}-${parts.day}`;
}

function naturalSort(a, b) {
  return a.localeCompare(b, undefined, { numeric: true });
}

window.printReport = printReport;
init();
