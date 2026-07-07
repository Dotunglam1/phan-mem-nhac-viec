const STORAGE_KEY = "reminder_app_v1";
const dayNames = {
  0: "Chủ nhật",
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7"
};

const state = loadState();
const notifiedTaskIds = new Set();

function createDefaultState() {
  return {
    tasks: [],
    events: [],
    wellness: {
      1: { breakfast: "", lunch: "", dinner: "", workout: "" },
      2: { breakfast: "", lunch: "", dinner: "", workout: "" },
      3: { breakfast: "", lunch: "", dinner: "", workout: "" },
      4: { breakfast: "", lunch: "", dinner: "", workout: "" },
      5: { breakfast: "", lunch: "", dinner: "", workout: "" },
      6: { breakfast: "", lunch: "", dinner: "", workout: "" },
      0: { breakfast: "", lunch: "", dinner: "", workout: "" }
    }
  };
}

function loadState() {
  const fallback = createDefaultState();

  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return fallback;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function normalizeImportedState(importedState) {
  return {
    tasks: Array.isArray(importedState.tasks) ? importedState.tasks : [],
    events: Array.isArray(importedState.events) ? importedState.events : [],
    wellness: { ...loadState().wellness, ...(importedState.wellness || {}) }
  };
}

function replaceState(nextState) {
  const normalized = normalizeImportedState(nextState);
  state.tasks = normalized.tasks;
  state.events = normalized.events;
  state.wellness = normalized.wellness;
  saveState();
  renderTasks();
  renderCalendar();
  renderWellness();
}

function clearAllData() {
  const freshState = createDefaultState();
  state.tasks = freshState.tasks;
  state.events = freshState.events;
  state.wellness = freshState.wellness;
  notifiedTaskIds.clear();
  localStorage.removeItem(STORAGE_KEY);
  saveState();
  renderTasks();
  renderCalendar();
  renderWellness();
}

function uid() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function formatDate(value) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "full" }).format(new Date(`${value}T00:00`));
}

function formatInputDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function todayInputValue() {
  return formatInputDate(new Date());
}

function setDefaultDates() {
  const today = todayInputValue();
  const currentDay = String(new Date(`${today}T00:00`).getDay());
  document.querySelector("#calendarSearchDate").value = today;
  document.querySelector("#eventDay").value = currentDay;
  document.querySelector("#wellnessSearchDate").value = today;
}

function renderTasks() {
  const list = document.querySelector("#taskList");
  const query = document.querySelector("#taskSearch").value.trim().toLowerCase();
  const now = Date.now();
  const visibleTasks = state.tasks
    .filter((task) => !task.done)
    .filter((task) => !Number.isNaN(new Date(task.deadline).getTime()))
    .filter((task) => `${task.project} ${task.name}`.toLowerCase().includes(query))
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));

  if (!visibleTasks.length) {
    list.innerHTML = `<div class="empty">Chưa có công việc đang làm.</div>`;
    return;
  }

  list.innerHTML = visibleTasks.map((task) => {
    const deadline = new Date(task.deadline).getTime();
    const diff = deadline - now;
    const statusClass = diff < 0 ? "overdue" : diff <= 60 * 60 * 1000 ? "due-soon" : "";
    const statusText = diff < 0 ? "Quá hạn" : diff <= 60 * 60 * 1000 ? "Sắp tới hạn" : "Đang theo dõi";

    return `
      <article class="item">
        <div>
          <strong>${escapeHtml(task.project)} - ${escapeHtml(task.name)}</strong>
          <div class="meta">Thời hạn: ${formatDateTime(task.deadline)} · <span class="${statusClass}">${statusText}</span></div>
        </div>
        <div class="actions">
          <label class="check-label">
            <input type="checkbox" data-complete-task="${task.id}">
            Đã xong
          </label>
          <button class="danger-button" type="button" data-delete-task="${task.id}">Xóa</button>
        </div>
      </article>
    `;
  }).join("");
}

function renderCalendar() {
  const view = document.querySelector("#calendarView");
  const selectedDate = document.querySelector("#calendarSearchDate").value || todayInputValue();
  const selectedDay = new Date(`${selectedDate}T00:00`).getDay();
  const selectedTime = document.querySelector("#calendarSearchTime").value;
  document.querySelector("#calendarSelectedDay").textContent = dayNames[selectedDay];
  const items = state.events
    .filter((event) => getEventDay(event) === selectedDay)
    .filter((event) => !selectedTime || (event.start <= selectedTime && event.end >= selectedTime))
    .sort((a, b) => a.start.localeCompare(b.start));

  if (!items.length) {
    view.innerHTML = `<div class="empty">Không có lịch công tác phù hợp.</div>`;
    return;
  }

  view.innerHTML = `
    <div class="schedule-table" role="table" aria-label="Lịch công tác">
      <div class="schedule-head" role="row">
        <span role="columnheader">Thứ</span>
        <span role="columnheader">Tên công việc</span>
        <span role="columnheader">Bắt đầu</span>
        <span role="columnheader">Kết thúc</span>
        <span role="columnheader">Xóa</span>
      </div>
      ${items.map((event) => `
        <div class="schedule-row" role="row">
          <span role="cell">${dayNames[selectedDay]}</span>
          <strong role="cell">${escapeHtml(event.title)}</strong>
          <span role="cell">${event.start}</span>
          <span role="cell">${event.end}</span>
          <span role="cell">
            <button class="danger-button compact-button" type="button" data-delete-event="${event.id}">Xóa</button>
          </span>
        </div>
      `).join("")}
    </div>
  `;
}

function getEventDay(event) {
  if (event.day !== undefined && event.day !== "") return Number(event.day);
  if (event.date) return new Date(`${event.date}T00:00`).getDay();
  return -1;
}

function renderWellness() {
  const dateValue = document.querySelector("#wellnessSearchDate").value || todayInputValue();
  const day = new Date(`${dateValue}T00:00`).getDay();
  const plan = state.wellness[day] || {};
  const result = document.querySelector("#wellnessResult");
  const weeklyPlan = document.querySelector("#weeklyPlan");
  syncWellnessForm(day);

  result.innerHTML = `
    <article class="wellness-today">
      <header class="wellness-today-header">
        <div>
          <span class="eyebrow">Lịch hôm nay</span>
          <h3>${dayNames[day]} - ${formatDate(dateValue)}</h3>
        </div>
      </header>
      <div class="meal-grid">
        <section class="meal-card breakfast-card">
          <span>Bữa sáng</span>
          <strong>${escapeHtml(plan.breakfast || "Chưa nhập")}</strong>
        </section>
        <section class="meal-card lunch-card">
          <span>Bữa trưa</span>
          <strong>${escapeHtml(plan.lunch || "Chưa nhập")}</strong>
        </section>
        <section class="meal-card dinner-card">
          <span>Bữa tối</span>
          <strong>${escapeHtml(plan.dinner || "Chưa nhập")}</strong>
        </section>
        <section class="meal-card workout-card">
          <span>Gym</span>
          <strong>${escapeHtml(plan.workout || "Chưa nhập")}</strong>
        </section>
      </div>
    </article>
  `;

  weeklyPlan.innerHTML = [1, 2, 3, 4, 5, 6, 0].map((key) => {
    const item = state.wellness[key] || {};
    return `
      <article class="week-card">
        <h3>${dayNames[key]}</h3>
        <p>Sáng: ${escapeHtml(item.breakfast || "Chưa nhập")}</p>
        <p>Trưa: ${escapeHtml(item.lunch || "Chưa nhập")}</p>
        <p>Tối: ${escapeHtml(item.dinner || "Chưa nhập")}</p>
        <p>Gym: ${escapeHtml(item.workout || "Chưa nhập")}</p>
      </article>
    `;
  }).join("");
}

function syncWellnessForm(day) {
  const item = state.wellness[day] || {};
  document.querySelector("#wellnessDay").value = String(day);
  document.querySelector("#breakfast").value = item.breakfast || "";
  document.querySelector("#lunch").value = item.lunch || "";
  document.querySelector("#dinner").value = item.dinner || "";
  document.querySelector("#workout").value = item.workout || "";
}

function setWellnessFormOpen(isOpen) {
  const panel = document.querySelector("#wellnessFormPanel");
  const button = document.querySelector("#toggleWellnessForm");
  panel.hidden = !isOpen;
  button.setAttribute("aria-expanded", String(isOpen));
  button.textContent = isOpen ? "Ẩn phần nhập" : "Nhập / sửa lịch";
}

function setTaskFormOpen(isOpen) {
  const panel = document.querySelector("#taskFormPanel");
  const button = document.querySelector("#toggleTaskForm");
  panel.hidden = !isOpen;
  button.setAttribute("aria-expanded", String(isOpen));
  button.textContent = isOpen ? "Ẩn phần nhập" : "Thêm việc";
}

function setEventFormOpen(isOpen) {
  const panel = document.querySelector("#eventFormPanel");
  const button = document.querySelector("#toggleEventForm");
  panel.hidden = !isOpen;
  button.setAttribute("aria-expanded", String(isOpen));
  button.textContent = isOpen ? "Ẩn phần nhập" : "Thêm lịch";
  if (isOpen) {
    const selectedDate = document.querySelector("#calendarSearchDate").value || todayInputValue();
    document.querySelector("#eventDay").value = String(new Date(`${selectedDate}T00:00`).getDay());
  }
}

function checkDueTasks() {
  const now = Date.now();
  state.tasks.filter((task) => !task.done).forEach((task) => {
    const deadline = new Date(task.deadline).getTime();
    if (deadline <= now && !notifiedTaskIds.has(task.id)) {
      notifiedTaskIds.add(task.id);
      notify(`Tới hạn: ${task.name}`, `Dự án: ${task.project}`);
    }
  });
  renderTasks();
}

function notify(title, body) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  new Notification(title, { body });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function exportData() {
  const backup = JSON.stringify(state, null, 2);
  const blob = new Blob([backup], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `nhac-viec-backup-${todayInputValue()}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function parseCsvRows(text) {
  const rows = [];
  let cell = "";
  let row = [];
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function normalizeHeader(value) {
  return String(value || "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase();
}

function findHeaderIndex(header, names) {
  return header.findIndex((item) => names.includes(item));
}

function headerIndexOrDefault(header, names, fallback) {
  const index = findHeaderIndex(header, names);
  return index >= 0 ? index : fallback;
}

function parseWeekday(value) {
  const normalized = String(value || "").trim().toLowerCase();
  if (["0", "chu nhat", "chủ nhật", "cn", "sunday"].includes(normalized)) return 0;
  const match = normalized.match(/[2-7]/);
  if (match) return Number(match[0]) - 1;
  if (normalized === "1") return 1;
  return null;
}

function isTimeValue(value) {
  return /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(value || "").trim());
}

function looksLikeEventRow(row) {
  return parseWeekday(row[1]) !== null && isTimeValue(row[2]) && isTimeValue(row[3]);
}

function isEventCsvRows(rows) {
  if (!rows.length) return false;
  const header = rows[0].map(normalizeHeader);
  const headerLooksRight = header.some((name) => ["tiêu đề", "tieu de", "title"].includes(name))
    && header.some((name) => ["bắt đầu", "bat dau", "start"].includes(name));
  return headerLooksRight || rows.slice(0, 5).some(looksLikeEventRow);
}

function importTasksFromCsv(text) {
  const rows = parseCsvRows(text);
  if (!rows.length) return 0;

  const header = rows[0].map(normalizeHeader);
  const hasHeader = header.includes("project") || header.includes("deadline");
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const projectIndex = hasHeader ? header.indexOf("project") : 0;
  const nameIndex = hasHeader ? header.indexOf("name") : 1;
  const deadlineIndex = hasHeader ? header.indexOf("deadline") : 2;
  const doneIndex = hasHeader ? header.indexOf("done") : 3;

  const importedTasks = dataRows
    .map((row) => ({
      id: uid(),
      project: row[projectIndex] || "",
      name: row[nameIndex] || "",
      deadline: row[deadlineIndex] || "",
      done: ["true", "1", "yes", "x", "done"].includes(String(row[doneIndex] || "").toLowerCase())
    }))
    .filter((task) => task.project && task.name && !Number.isNaN(new Date(task.deadline).getTime()));

  state.tasks = [...state.tasks, ...importedTasks];
  saveState();
  renderTasks();
  return importedTasks.length;
}

function importEventsFromCsv(text) {
  const rows = parseCsvRows(text);
  if (!rows.length) return 0;

  const header = rows[0].map(normalizeHeader);
  const hasHeader = header.some((name) => ["tiêu đề", "tieu de", "title"].includes(name))
    || header.some((name) => ["bắt đầu", "bat dau", "start"].includes(name))
    || !looksLikeEventRow(rows[0]);
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const titleIndex = hasHeader ? headerIndexOrDefault(header, ["tiêu đề", "tieu de", "title", "ten cong viec", "tên công việc", "name"], 0) : 0;
  const dayIndex = hasHeader ? headerIndexOrDefault(header, ["ngày", "ngay", "thứ", "thu", "day"], 1) : 1;
  const startIndex = hasHeader ? headerIndexOrDefault(header, ["bắt đầu", "bat dau", "start"], 2) : 2;
  const endIndex = hasHeader ? headerIndexOrDefault(header, ["kết thúc", "ket thuc", "end"], 3) : 3;

  const importedEvents = dataRows
    .map((row) => ({
      id: uid(),
      title: row[titleIndex] || "",
      day: parseWeekday(row[dayIndex]),
      start: row[startIndex] || "",
      end: row[endIndex] || ""
    }))
    .filter((event) => event.title && event.day !== null && isTimeValue(event.start) && isTimeValue(event.end));

  state.events = [...state.events, ...importedEvents];
  saveState();
  renderCalendar();
  return importedEvents.length;
}

async function importFile(file) {
  const text = await file.text();
  const extension = file.name.split(".").pop().toLowerCase();

  if (extension === "json" || file.type === "application/json") {
    replaceState(JSON.parse(text));
    alert("Đã import dữ liệu JSON.");
    return;
  }

  if (extension === "csv" || file.type === "text/csv") {
    const rows = parseCsvRows(text);
    const isEventCsv = isEventCsvRows(rows);
    const count = isEventCsv ? importEventsFromCsv(text) : importTasksFromCsv(text);
    alert(isEventCsv ? `Đã import ${count} lịch công tác từ CSV.` : `Đã import ${count} công việc từ CSV.`);
    return;
  }

  alert("File chưa hỗ trợ. Hãy dùng .json hoặc .csv.");
}

async function loadSampleData() {
  const confirmed = confirm("Xóa dữ liệu hiện tại và nạp lại từ file mẫu trên server?");
  if (!confirmed) return;

  clearAllData();

  const [eventResponse, wellnessResponse] = await Promise.all([
    fetch("mau_import_lich_cong_tac.csv", { cache: "no-store" }),
    fetch("mau_import_an_uong_gym.json", { cache: "no-store" })
  ]);

  if (!eventResponse.ok) throw new Error("Không đọc được file lịch công tác mẫu.");
  if (!wellnessResponse.ok) throw new Error("Không đọc được file ăn uống/gym mẫu.");

  const eventText = await eventResponse.text();
  const wellnessData = await wellnessResponse.json();
  const eventCount = importEventsFromCsv(eventText);
  state.wellness = { ...state.wellness, ...(wellnessData.wellness || {}) };
  saveState();
  renderCalendar();
  renderWellness();

  alert(`Đã nạp ${eventCount} lịch công tác và dữ liệu ăn uống/gym mẫu.`);
}

function bindEvents() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab, .panel").forEach((item) => item.classList.remove("active"));
      tab.classList.add("active");
      document.querySelector(`#${tab.dataset.tab}`).classList.add("active");
    });
  });

  document.querySelector("#importData").addEventListener("click", () => {
    document.querySelector("#importFile").click();
  });

  document.querySelector("#importFile").addEventListener("change", async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      await importFile(file);
    } catch (error) {
      alert(`Import lỗi: ${error.message}`);
    } finally {
      event.target.value = "";
    }
  });

  document.querySelector("#exportData").addEventListener("click", exportData);

  document.querySelector("#loadSampleData").addEventListener("click", async () => {
    try {
      await loadSampleData();
    } catch (error) {
      alert(`Nạp dữ liệu mẫu lỗi: ${error.message}`);
    }
  });

  document.querySelector("#clearData").addEventListener("click", () => {
    const confirmed = confirm("Xóa toàn bộ nhắc việc, lịch công tác và lịch ăn uống/gym hiện tại?");
    if (!confirmed) return;
    clearAllData();
    setTaskFormOpen(false);
    setEventFormOpen(false);
    setWellnessFormOpen(false);
    alert("Đã xóa sạch dữ liệu. Bạn có thể import lại file mới.");
  });

  document.querySelector("#enableNotifications").addEventListener("click", async () => {
    if (!("Notification" in window)) {
      alert("Trình duyệt này chưa hỗ trợ thông báo.");
      return;
    }
    const permission = await Notification.requestPermission();
    alert(permission === "granted" ? "Đã bật nhắc tới hạn." : "Bạn chưa cấp quyền thông báo.");
  });

  document.querySelector("#taskForm").addEventListener("submit", (event) => {
    event.preventDefault();
    state.tasks.push({
      id: uid(),
      project: document.querySelector("#projectName").value.trim(),
      name: document.querySelector("#taskName").value.trim(),
      deadline: document.querySelector("#taskDeadline").value,
      done: false
    });
    event.currentTarget.reset();
    saveState();
    setTaskFormOpen(false);
    renderTasks();
  });

  document.querySelector("#toggleTaskForm").addEventListener("click", () => {
    const panel = document.querySelector("#taskFormPanel");
    setTaskFormOpen(panel.hidden);
  });

  document.querySelector("#taskSearch").addEventListener("input", renderTasks);

  document.querySelector("#taskList").addEventListener("click", (event) => {
    const completeId = event.target.dataset.completeTask;
    const deleteId = event.target.dataset.deleteTask;
    if (completeId) {
      const task = state.tasks.find((item) => item.id === completeId);
      if (task) task.done = true;
    }
    if (deleteId) {
      state.tasks = state.tasks.filter((item) => item.id !== deleteId);
    }
    saveState();
    renderTasks();
  });

  document.querySelector("#eventForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const start = document.querySelector("#eventStart").value;
    const end = document.querySelector("#eventEnd").value;
    if (end < start) {
      alert("Giờ kết thúc phải sau giờ bắt đầu.");
      return;
    }
    state.events.push({
      id: uid(),
      title: document.querySelector("#eventTitle").value.trim(),
      day: Number(document.querySelector("#eventDay").value),
      start,
      end
    });
    event.currentTarget.reset();
    const selectedDate = document.querySelector("#calendarSearchDate").value || todayInputValue();
    document.querySelector("#eventDay").value = String(new Date(`${selectedDate}T00:00`).getDay());
    saveState();
    setEventFormOpen(false);
    renderCalendar();
  });

  document.querySelector("#toggleEventForm").addEventListener("click", () => {
    const panel = document.querySelector("#eventFormPanel");
    setEventFormOpen(panel.hidden);
  });

  ["#calendarSearchDate", "#calendarSearchTime"].forEach((selector) => {
    document.querySelector(selector).addEventListener("input", () => {
      renderCalendar();
      if (selector === "#calendarSearchDate") {
        const selectedDate = document.querySelector("#calendarSearchDate").value || todayInputValue();
        document.querySelector("#eventDay").value = String(new Date(`${selectedDate}T00:00`).getDay());
      }
    });
  });

  document.querySelector("#calendarView").addEventListener("click", (event) => {
    const deleteId = event.target.dataset.deleteEvent;
    if (!deleteId) return;
    state.events = state.events.filter((item) => item.id !== deleteId);
    saveState();
    renderCalendar();
  });

  document.querySelector("#wellnessForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const day = document.querySelector("#wellnessDay").value;
    state.wellness[day] = {
      breakfast: document.querySelector("#breakfast").value.trim(),
      lunch: document.querySelector("#lunch").value.trim(),
      dinner: document.querySelector("#dinner").value.trim(),
      workout: document.querySelector("#workout").value.trim()
    };
    saveState();
    setWellnessFormOpen(false);
    renderWellness();
  });

  document.querySelector("#toggleWellnessForm").addEventListener("click", () => {
    const panel = document.querySelector("#wellnessFormPanel");
    setWellnessFormOpen(panel.hidden);
  });

  document.querySelector("#wellnessDay").addEventListener("change", (event) => {
    syncWellnessForm(Number(event.target.value));
  });

  document.querySelector("#wellnessSearchDate").addEventListener("input", renderWellness);
}

async function registerServiceWorker() {
  if ("serviceWorker" in navigator) {
    try {
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloading) return;
        reloading = true;
        window.location.reload();
      });
      const registration = await navigator.serviceWorker.register("sw.js");
      await registration.update();
    } catch {
      // The app still works without offline caching.
    }
  }
}

setDefaultDates();
bindEvents();
renderTasks();
renderCalendar();
renderWellness();
registerServiceWorker();
setInterval(checkDueTasks, 30000);
