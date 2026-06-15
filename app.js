"use strict";

const STORAGE_KEY = "bingolife-state-v1";
const TASK_XP = 20;
const BINGO_XP = 50;

const defaultTasks = [
  { title: "整理今日待辦", category: "生活" },
  { title: "喝足 8 杯水", category: "健康" },
  { title: "閱讀 20 分鐘", category: "學習" },
  { title: "完成一件重要工作", category: "工作" },
  { title: "運動或伸展", category: "健康" },
  { title: "記錄今日收穫", category: "生活" },
  { title: "清理桌面", category: "環境" },
  { title: "學一個新技巧", category: "學習" },
  { title: "提早 10 分鐘休息", category: "休息" }
];

// Small DOM helpers keep the rest of the app readable without introducing a framework.
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const todayKey = () => toDateKey(new Date());

const state = loadState();
let selectedDate = todayKey();
let visibleBingoLineKeys = new Set();
let noteStatusTimer = null;

const els = {
  body: document.body,
  navItems: $$(".nav-item"),
  views: $$(".view"),
  viewTitle: $("#viewTitle"),
  todayText: $("#todayText"),
  levelText: $("#levelText"),
  titleText: $("#titleText"),
  levelProgress: $("#levelProgress"),
  xpText: $("#xpText"),
  darkModeToggle: $("#darkModeToggle"),
  accentPicker: $("#accentPicker"),
  quickAddTask: $("#quickAddTask"),
  sizeButtons: $$(".segmented button"),
  taskSearch: $("#taskSearch"),
  categoryFilter: $("#categoryFilter"),
  clearFilters: $("#clearFilters"),
  bingoBoard: $("#bingoBoard"),
  boardRate: $("#boardRate"),
  boardDone: $("#boardDone"),
  boardBingos: $("#boardBingos"),
  taskList: $("#taskList"),
  addTaskButton: $("#addTaskButton"),
  taskModal: $("#taskModal"),
  taskForm: $("#taskForm"),
  taskModalTitle: $("#taskModalTitle"),
  taskId: $("#taskId"),
  taskTitle: $("#taskTitle"),
  taskCategory: $("#taskCategory"),
  taskDueDate: $("#taskDueDate"),
  todayRate: $("#todayRate"),
  summaryTodayRate: $("#summaryTodayRate"),
  weekRate: $("#weekRate"),
  monthRate: $("#monthRate"),
  dashboardBingos: $("#dashboardBingos"),
  totalCompleted: $("#totalCompleted"),
  dashboardLevel: $("#dashboardLevel"),
  taskStreak: $("#taskStreak"),
  bingoStreak: $("#bingoStreak"),
  todayTasks: $("#todayTasks"),
  todayTaskCount: $("#todayTaskCount"),
  upcomingEvents: $("#upcomingEvents"),
  upcomingCount: $("#upcomingCount"),
  dashboardPrevMonth: $("#dashboardPrevMonth"),
  dashboardNextMonth: $("#dashboardNextMonth"),
  dashboardMonthLabel: $("#dashboardMonthLabel"),
  dashboardCalendarGrid: $("#dashboardCalendarGrid"),
  prevMonth: $("#prevMonth"),
  nextMonth: $("#nextMonth"),
  monthLabel: $("#monthLabel"),
  calendarGrid: $("#calendarGrid"),
  selectedDateTitle: $("#selectedDateTitle"),
  selectedDateSubtitle: $("#selectedDateSubtitle"),
  dayNote: $("#dayNote"),
  noteStatus: $("#noteStatus"),
  dayTasks: $("#dayTasks"),
  dayEvents: $("#dayEvents"),
  addEventButton: $("#addEventButton"),
  eventModal: $("#eventModal"),
  eventForm: $("#eventForm"),
  eventModalTitle: $("#eventModalTitle"),
  eventId: $("#eventId"),
  eventTitle: $("#eventTitle"),
  eventDate: $("#eventDate"),
  eventTime: $("#eventTime"),
  eventNote: $("#eventNote")
};

// All persistent data lives in localStorage, so the app works from file:// or GitHub Pages.
function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      return normalizeState(JSON.parse(saved));
    } catch (error) {
      console.warn("勾勾 state reset because saved data was invalid.", error);
    }
  }

  return normalizeState({
    settings: {
      boardSize: 3,
      darkMode: false,
      accent: "#8a5a38",
      search: "",
      categoryFilter: "all",
      calendarMonth: todayKey().slice(0, 7)
    },
    tasks: defaultTasks.map((task, index) => ({
      id: createId(),
      title: task.title,
      category: task.category,
      dueDate: todayKey(),
      completed: false,
      completedAt: null,
      createdAt: new Date(Date.now() + index).toISOString()
    })),
    events: [],
    dailyNotes: {},
    xp: 0,
    xpTaskIds: [],
    bingoAwardKeys: [],
    taskDates: [],
    bingoDates: [],
    totalBingos: 0
  });
}

function normalizeState(nextState) {
  return {
    settings: {
      boardSize: Number(nextState.settings?.boardSize) || 3,
      darkMode: Boolean(nextState.settings?.darkMode),
      accent: normalizeAccent(nextState.settings?.accent),
      search: nextState.settings?.search || "",
      categoryFilter: nextState.settings?.categoryFilter || "all",
      calendarMonth: nextState.settings?.calendarMonth || todayKey().slice(0, 7)
    },
    tasks: Array.isArray(nextState.tasks) ? nextState.tasks : [],
    events: Array.isArray(nextState.events) ? nextState.events : [],
    dailyNotes: nextState.dailyNotes && typeof nextState.dailyNotes === "object" ? nextState.dailyNotes : {},
    xp: Number(nextState.xp) || 0,
    xpTaskIds: Array.isArray(nextState.xpTaskIds) ? nextState.xpTaskIds : [],
    bingoAwardKeys: Array.isArray(nextState.bingoAwardKeys) ? nextState.bingoAwardKeys : [],
    taskDates: uniqueDates(nextState.taskDates || []),
    bingoDates: uniqueDates(nextState.bingoDates || []),
    totalBingos: Number(nextState.totalBingos) || 0
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function normalizeAccent(accent) {
  if (!accent || accent.toLowerCase() === "#6c7df7") {
    return "#8a5a38";
  }
  return accent;
}

function createId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Date helpers use local time so streaks and calendar markers match the user's day.
function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(dateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(dateKey, options = {}) {
  return new Intl.DateTimeFormat("zh-TW", {
    month: "long",
    day: "numeric",
    weekday: options.weekday ? "short" : undefined
  }).format(parseDate(dateKey));
}

function sameMonth(dateKey, monthKey) {
  return dateKey?.startsWith(monthKey);
}

function uniqueDates(dates) {
  return [...new Set(dates.filter(Boolean))].sort();
}

function getLevelInfo(xp) {
  const level = Math.floor(xp / 100) + 1;
  const current = xp % 100;
  const title =
    level >= 50 ? "傳奇玩家" :
    level >= 20 ? "高效達人" :
    level >= 10 ? "習慣養成者" :
    level >= 5 ? "執行者" :
    "新手";
  return { level, current, title };
}

function init() {
  applyTheme();
  bindEvents();
  renderAll();
}

function bindEvents() {
  els.navItems.forEach((button) => {
    button.addEventListener("click", () => switchView(button.dataset.view));
  });

  els.sizeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.settings.boardSize = Number(button.dataset.size);
      saveState();
      renderAll();
    });
  });

  els.darkModeToggle.addEventListener("change", () => {
    state.settings.darkMode = els.darkModeToggle.checked;
    saveState();
    applyTheme();
  });

  els.accentPicker.addEventListener("input", () => {
    state.settings.accent = els.accentPicker.value;
    saveState();
    applyTheme();
  });

  els.taskSearch.addEventListener("input", () => {
    state.settings.search = els.taskSearch.value.trim();
    saveState();
    renderBingo();
  });

  els.categoryFilter.addEventListener("change", () => {
    state.settings.categoryFilter = els.categoryFilter.value;
    saveState();
    renderBingo();
  });

  els.clearFilters.addEventListener("click", () => {
    state.settings.search = "";
    state.settings.categoryFilter = "all";
    saveState();
    renderAll();
  });

  els.quickAddTask.addEventListener("click", () => openTaskModal());
  els.addTaskButton.addEventListener("click", () => openTaskModal());
  els.addEventButton.addEventListener("click", () => openEventModal({ date: selectedDate }));

  els.taskForm.addEventListener("submit", saveTaskFromForm);
  els.eventForm.addEventListener("submit", saveEventFromForm);
  els.dayNote.addEventListener("input", saveSelectedDayNote);
  els.dayNote.addEventListener("blur", renderCalendar);

  els.prevMonth.addEventListener("click", () => changeMonth(-1));
  els.nextMonth.addEventListener("click", () => changeMonth(1));
  els.dashboardPrevMonth.addEventListener("click", () => changeMonth(-1));
  els.dashboardNextMonth.addEventListener("click", () => changeMonth(1));

  document.addEventListener("click", (event) => {
    const closeButton = event.target.closest("[data-close]");
    if (closeButton) {
      const modal = document.getElementById(closeButton.dataset.close);
      modal?.close();
    }
  });
}

function applyTheme() {
  els.body.classList.toggle("dark", state.settings.darkMode);
  document.documentElement.style.setProperty("--accent", state.settings.accent);
  els.darkModeToggle.checked = state.settings.darkMode;
  els.accentPicker.value = state.settings.accent;
}

function renderAll() {
  els.todayText.textContent = new Intl.DateTimeFormat("zh-TW", {
    dateStyle: "full"
  }).format(new Date());

  renderLevel();
  renderDashboard();
  renderBingo();
  renderCalendar();
}

function switchView(viewName) {
  const titles = {
    dashboard: "儀表板",
    bingo: "Bingo 任務",
    calendar: "行事曆"
  };

  els.navItems.forEach((button) => button.classList.toggle("active", button.dataset.view === viewName));
  els.views.forEach((view) => view.classList.toggle("active", view.id === `${viewName}View`));
  els.viewTitle.textContent = titles[viewName] || "勾勾";
}

function renderLevel() {
  const { level, current, title } = getLevelInfo(state.xp);
  els.levelText.textContent = `Lv${level}`;
  els.titleText.textContent = title;
  els.levelProgress.style.width = `${current}%`;
  els.xpText.textContent = `${current} / 100 XP`;
  els.dashboardLevel.textContent = `Lv${level}`;
}

function renderDashboard() {
  const today = todayKey();
  const weekRange = getWeekRange(today);
  const monthKey = today.slice(0, 7);

  const todayRate = completionRate((task) => task.dueDate === today);
  els.todayRate.textContent = `${todayRate}%`;
  els.summaryTodayRate.textContent = `今日 ${todayRate}%`;
  els.weekRate.textContent = `${completionRate((task) => isBetween(task.dueDate, weekRange.start, weekRange.end))}%`;
  els.monthRate.textContent = `${completionRate((task) => sameMonth(task.dueDate, monthKey))}%`;
  els.dashboardBingos.textContent = String(state.totalBingos);
  els.totalCompleted.textContent = String(state.tasks.filter((task) => task.completed).length);
  els.taskStreak.textContent = `${currentStreak(state.taskDates)} 天 / 最佳 ${bestStreak(state.taskDates)} 天`;
  els.bingoStreak.textContent = `${currentStreak(state.bingoDates)} 天 / 最佳 ${bestStreak(state.bingoDates)} 天`;

  const tasksToday = state.tasks.filter((task) => task.dueDate === today);
  els.todayTaskCount.textContent = `${tasksToday.length} 項`;
  renderCompactList(els.todayTasks, tasksToday, renderTaskCompact);

  const upcoming = state.events
    .filter((event) => event.date >= today)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .slice(0, 6);
  els.upcomingCount.textContent = `${upcoming.length} 項`;
  renderCompactList(els.upcomingEvents, upcoming, renderEventCompact);
}

function completionRate(predicate) {
  const scopedTasks = state.tasks.filter((task) => task.dueDate && predicate(task));
  if (scopedTasks.length === 0) return 0;
  return Math.round((scopedTasks.filter((task) => task.completed).length / scopedTasks.length) * 100);
}

function getWeekRange(dateKey) {
  const date = parseDate(dateKey);
  const day = date.getDay();
  const start = new Date(date);
  start.setDate(date.getDate() - day);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start: toDateKey(start), end: toDateKey(end) };
}

function isBetween(dateKey, start, end) {
  return Boolean(dateKey && dateKey >= start && dateKey <= end);
}

function currentStreak(dates) {
  const dateSet = new Set(dates);
  let cursor = parseDate(todayKey());
  let count = 0;

  while (dateSet.has(toDateKey(cursor))) {
    count += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return count;
}

function bestStreak(dates) {
  const sorted = uniqueDates(dates);
  let best = 0;
  let current = 0;
  let previous = null;

  sorted.forEach((dateKey) => {
    if (!previous || daysBetween(previous, dateKey) === 1) {
      current += 1;
    } else {
      current = 1;
    }
    best = Math.max(best, current);
    previous = dateKey;
  });

  return best;
}

function daysBetween(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}

function renderBingo() {
  const boardTasks = getFilteredTasks().slice(0, state.settings.boardSize ** 2);
  const lines = getCompletedLines(boardTasks, state.settings.boardSize);
  visibleBingoLineKeys = new Set(lines.map((line) => line.key));
  awardNewBingos(lines);

  renderFilters();
  renderBoard(boardTasks, lines);
  renderTaskList();
  renderDashboard();
  renderLevel();
}

function getFilteredTasks() {
  const search = state.settings.search.toLowerCase();
  const category = state.settings.categoryFilter;

  return state.tasks
    .filter((task) => {
      const haystack = `${task.title} ${task.category || ""} ${task.dueDate || ""}`.toLowerCase();
      const matchSearch = !search || haystack.includes(search);
      const matchCategory = category === "all" || (task.category || "未分類") === category;
      return matchSearch && matchCategory;
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function renderFilters() {
  const categories = [...new Set(state.tasks.map((task) => task.category || "未分類"))].sort();
  els.categoryFilter.innerHTML = `<option value="all">全部</option>${categories.map((category) => (
    `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`
  )).join("")}`;
  if (!categories.includes(state.settings.categoryFilter)) {
    state.settings.categoryFilter = "all";
    saveState();
  }
  els.categoryFilter.value = state.settings.categoryFilter;
  els.taskSearch.value = state.settings.search;

  els.sizeButtons.forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.size) === state.settings.boardSize);
  });
}

function renderBoard(boardTasks, lines) {
  const size = state.settings.boardSize;
  const totalCells = size ** 2;
  const completedCount = boardTasks.filter((task) => task.completed).length;
  const rate = boardTasks.length === 0 ? 0 : Math.round((completedCount / boardTasks.length) * 100);

  els.boardRate.textContent = `${rate}%`;
  els.boardDone.textContent = `${completedCount} / ${boardTasks.length}`;
  els.boardBingos.textContent = String(lines.length);
  els.bingoBoard.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;

  els.bingoBoard.innerHTML = Array.from({ length: totalCells }, (_, index) => {
    const task = boardTasks[index];
    if (!task) {
      return `<button class="bingo-cell placeholder" type="button" data-empty-cell>新增任務</button>`;
    }

    const lineClass = lines.some((line) => line.indexes.includes(index)) ? " bingo-line" : "";
    return `
      <button class="bingo-cell${task.completed ? " done" : ""}${lineClass}" type="button" data-toggle-task="${task.id}">
        <span class="cell-title">${escapeHtml(task.title)}</span>
        <span class="cell-meta">
          <span class="badge">${escapeHtml(task.category || "未分類")}</span>
          ${task.dueDate ? `<span>${escapeHtml(task.dueDate)}</span>` : ""}
        </span>
      </button>
    `;
  }).join("");

  els.bingoBoard.querySelectorAll("[data-toggle-task]").forEach((button) => {
    button.addEventListener("click", () => toggleTask(button.dataset.toggleTask));
  });
  els.bingoBoard.querySelectorAll("[data-empty-cell]").forEach((button) => {
    button.addEventListener("click", () => openTaskModal());
  });
}

function getCompletedLines(tasks, size) {
  const lines = [];
  const indexes = Array.from({ length: size ** 2 }, (_, index) => index);
  const rowLines = Array.from({ length: size }, (_, row) => indexes.slice(row * size, row * size + size));
  const columnLines = Array.from({ length: size }, (_, column) => indexes.filter((index) => index % size === column));
  const diagonalLines = [
    indexes.filter((index) => index % (size + 1) === 0),
    indexes.filter((index) => index > 0 && index < size ** 2 - 1 && index % (size - 1) === 0)
  ];

  [...rowLines, ...columnLines, ...diagonalLines].forEach((lineIndexes) => {
    const lineTasks = lineIndexes.map((index) => tasks[index]);
    if (lineTasks.length === size && lineTasks.every((task) => task?.completed)) {
      const taskIds = lineTasks.map((task) => task.id).join("-");
      lines.push({ indexes: lineIndexes, key: `${size}:${taskIds}` });
    }
  });

  return lines;
}

function awardNewBingos(lines) {
  let changed = false;
  lines.forEach((line) => {
    if (!state.bingoAwardKeys.includes(line.key)) {
      state.bingoAwardKeys.push(line.key);
      state.bingoDates = uniqueDates([...state.bingoDates, todayKey()]);
      state.totalBingos += 1;
      state.xp += BINGO_XP;
      changed = true;
    }
  });

  if (changed) {
    saveState();
  }
}

function renderTaskList() {
  const tasks = getFilteredTasks();
  if (tasks.length === 0) {
    els.taskList.innerHTML = `<div class="empty-state">目前沒有符合條件的任務。</div>`;
    return;
  }

  els.taskList.innerHTML = tasks.map((task) => `
    <article class="task-row${task.completed ? " done" : ""}">
      <button class="check-button" type="button" aria-label="切換完成" data-toggle-task="${task.id}">✓</button>
      <div>
        <div class="item-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">
          <span class="badge">${escapeHtml(task.category || "未分類")}</span>
          ${task.dueDate ? `<span>截止 ${escapeHtml(task.dueDate)}</span>` : "<span>無截止日</span>"}
        </div>
      </div>
      <div class="row-actions">
        <button type="button" title="編輯" data-edit-task="${task.id}">編輯</button>
        <button type="button" title="刪除" data-delete-task="${task.id}">刪除</button>
      </div>
    </article>
  `).join("");

  els.taskList.querySelectorAll("[data-toggle-task]").forEach((button) => {
    button.addEventListener("click", () => toggleTask(button.dataset.toggleTask));
  });
  els.taskList.querySelectorAll("[data-edit-task]").forEach((button) => {
    button.addEventListener("click", () => openTaskModal(button.dataset.editTask));
  });
  els.taskList.querySelectorAll("[data-delete-task]").forEach((button) => {
    button.addEventListener("click", () => deleteTask(button.dataset.deleteTask));
  });
}

function toggleTask(taskId) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) return;

  task.completed = !task.completed;
  task.completedAt = task.completed ? new Date().toISOString() : null;

  if (task.completed) {
    state.taskDates = uniqueDates([...state.taskDates, todayKey()]);
    if (!state.xpTaskIds.includes(task.id)) {
      state.xpTaskIds.push(task.id);
      state.xp += TASK_XP;
    }
  }

  saveState();
  renderAll();
}

function openTaskModal(taskId = "") {
  const task = state.tasks.find((item) => item.id === taskId);
  els.taskModalTitle.textContent = task ? "編輯任務" : "新增任務";
  els.taskId.value = task?.id || "";
  els.taskTitle.value = task?.title || "";
  els.taskCategory.value = task?.category || "";
  els.taskDueDate.value = task?.dueDate || selectedDate || todayKey();
  els.taskModal.showModal();
  els.taskTitle.focus();
}

function saveTaskFromForm(event) {
  event.preventDefault();
  const id = els.taskId.value;
  const payload = {
    title: els.taskTitle.value.trim(),
    category: els.taskCategory.value.trim() || "未分類",
    dueDate: els.taskDueDate.value
  };

  if (!payload.title) return;

  if (id) {
    const task = state.tasks.find((item) => item.id === id);
    Object.assign(task, payload);
  } else {
    state.tasks.push({
      id: createId(),
      ...payload,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString()
    });
  }

  saveState();
  els.taskModal.close();
  renderAll();
}

function deleteTask(taskId) {
  if (!confirm("確定要刪除這個任務嗎？")) return;
  state.tasks = state.tasks.filter((task) => task.id !== taskId);
  state.xpTaskIds = state.xpTaskIds.filter((id) => id !== taskId);
  saveState();
  renderAll();
}

function renderCalendar() {
  const [year, month] = state.settings.calendarMonth.split("-").map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const start = new Date(firstDay);
  start.setDate(firstDay.getDate() - firstDay.getDay());
  const calendarHtml = buildCalendarHtml(start, month);

  els.monthLabel.textContent = `${year} 年 ${month} 月`;
  els.dashboardMonthLabel.textContent = `${year} 年 ${month} 月`;
  els.calendarGrid.innerHTML = calendarHtml;
  els.dashboardCalendarGrid.innerHTML = calendarHtml;

  bindCalendarDates(els.calendarGrid, { focusNote: true });
  bindCalendarDates(els.dashboardCalendarGrid, { openCalendar: true });

  renderSelectedDay();
}

function buildCalendarHtml(start, month) {
  return Array.from({ length: 42 }, (_, offset) => {
    const date = new Date(start);
    date.setDate(start.getDate() + offset);
    const dateKey = toDateKey(date);
    const isCurrentMonth = date.getMonth() === month - 1;
    const completionClass = getDateCompletionClass(dateKey);
    const hasEvent = state.events.some((event) => event.date === dateKey);
    const hasNote = Boolean(state.dailyNotes[dateKey]?.trim());

    return `
      <button class="day-cell${isCurrentMonth ? "" : " muted"}${dateKey === todayKey() ? " today" : ""}${dateKey === selectedDate ? " selected" : ""}" type="button" data-date="${dateKey}">
        <span class="day-number">${date.getDate()}</span>
        <span class="day-dots">
          ${completionClass ? `<span class="dot ${completionClass}" title="任務完成率"></span>` : ""}
          ${hasEvent ? '<span class="dot event" title="行程"></span>' : ""}
          ${hasNote ? '<span class="dot note" title="備註"></span>' : ""}
        </span>
      </button>
    `;
  }).join("");
}

function bindCalendarDates(container, options = {}) {
  container.querySelectorAll("[data-date]").forEach((button) => {
    button.addEventListener("click", () => {
      selectedDate = button.dataset.date;
      renderCalendar();
      if (options.openCalendar) {
        switchView("calendar");
      }
      if (options.focusNote || options.openCalendar) {
        window.setTimeout(() => els.dayNote.focus(), 0);
      }
    });
  });
}

function changeMonth(delta) {
  const [year, month] = state.settings.calendarMonth.split("-").map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  state.settings.calendarMonth = toDateKey(date).slice(0, 7);
  saveState();
  renderCalendar();
}

function renderSelectedDay() {
  els.selectedDateTitle.textContent = formatDate(selectedDate, { weekday: true });
  els.selectedDateSubtitle.textContent = selectedDate;
  els.dayNote.value = state.dailyNotes[selectedDate] || "";
  els.noteStatus.textContent = "自動儲存";

  const tasks = state.tasks.filter((task) => task.dueDate === selectedDate);
  renderCompactList(els.dayTasks, tasks, renderTaskCompact);

  const events = state.events
    .filter((event) => event.date === selectedDate)
    .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));
  renderCompactList(els.dayEvents, events, renderEventCompact);
}

function getDateCompletionClass(dateKey) {
  const tasks = state.tasks.filter((task) => task.dueDate === dateKey);
  if (tasks.length === 0) return "";

  const completed = tasks.filter((task) => task.completed).length;
  const rate = Math.round((completed / tasks.length) * 100);

  if (rate === 100) return "rate-full";
  if (rate >= 50) return "rate-half";
  if (rate === 0) return "rate-zero";
  return "rate-low";
}

function saveSelectedDayNote() {
  const note = els.dayNote.value.trim();
  if (note) {
    state.dailyNotes[selectedDate] = els.dayNote.value;
  } else {
    delete state.dailyNotes[selectedDate];
  }

  saveState();
  els.noteStatus.textContent = "已儲存";
  window.clearTimeout(noteStatusTimer);
  noteStatusTimer = window.setTimeout(() => {
    els.noteStatus.textContent = "自動儲存";
  }, 1200);
}

function openEventModal(eventIdOrPayload = {}) {
  const eventId = typeof eventIdOrPayload === "string" ? eventIdOrPayload : "";
  const event = state.events.find((item) => item.id === eventId);
  const date = typeof eventIdOrPayload === "object" ? eventIdOrPayload.date : selectedDate;

  els.eventModalTitle.textContent = event ? "編輯行程" : "新增行程";
  els.eventId.value = event?.id || "";
  els.eventTitle.value = event?.title || "";
  els.eventDate.value = event?.date || date || todayKey();
  els.eventTime.value = event?.time || "";
  els.eventNote.value = event?.note || "";
  els.eventModal.showModal();
  els.eventTitle.focus();
}

function saveEventFromForm(event) {
  event.preventDefault();
  const id = els.eventId.value;
  const payload = {
    title: els.eventTitle.value.trim(),
    date: els.eventDate.value,
    time: els.eventTime.value,
    note: els.eventNote.value.trim()
  };

  if (!payload.title || !payload.date) return;

  if (id) {
    const schedule = state.events.find((item) => item.id === id);
    Object.assign(schedule, payload);
  } else {
    state.events.push({
      id: createId(),
      ...payload,
      createdAt: new Date().toISOString()
    });
  }

  selectedDate = payload.date;
  saveState();
  els.eventModal.close();
  renderAll();
}

function deleteEvent(eventId) {
  if (!confirm("確定要刪除這個行程嗎？")) return;
  state.events = state.events.filter((event) => event.id !== eventId);
  saveState();
  renderAll();
}

function renderCompactList(container, items, renderer) {
  if (items.length === 0) {
    container.innerHTML = `<div class="empty-state">目前沒有資料。</div>`;
    return;
  }
  container.innerHTML = items.map(renderer).join("");

  container.querySelectorAll("[data-toggle-task]").forEach((button) => {
    button.addEventListener("click", () => toggleTask(button.dataset.toggleTask));
  });
  container.querySelectorAll("[data-edit-task]").forEach((button) => {
    button.addEventListener("click", () => openTaskModal(button.dataset.editTask));
  });
  container.querySelectorAll("[data-edit-event]").forEach((button) => {
    button.addEventListener("click", () => openEventModal(button.dataset.editEvent));
  });
  container.querySelectorAll("[data-delete-event]").forEach((button) => {
    button.addEventListener("click", () => deleteEvent(button.dataset.deleteEvent));
  });
}

function renderTaskCompact(task) {
  return `
    <article class="task-row${task.completed ? " done" : ""}">
      <button class="check-button" type="button" aria-label="切換完成" data-toggle-task="${task.id}">✓</button>
      <div>
        <div class="item-title">${escapeHtml(task.title)}</div>
        <div class="task-meta">
          <span class="badge">${escapeHtml(task.category || "未分類")}</span>
          ${task.dueDate ? `<span>${escapeHtml(task.dueDate)}</span>` : ""}
        </div>
      </div>
      <div class="row-actions">
        <button type="button" data-edit-task="${task.id}">編輯</button>
      </div>
    </article>
  `;
}

function renderEventCompact(event) {
  return `
    <article class="event-row">
      <div class="badge">${escapeHtml(event.time || "全天")}</div>
      <div>
        <div class="item-title">${escapeHtml(event.title)}</div>
        <div class="event-meta">
          <span>${escapeHtml(event.date)}</span>
          ${event.note ? `<span>${escapeHtml(event.note)}</span>` : ""}
        </div>
      </div>
      <div class="row-actions">
        <button type="button" data-edit-event="${event.id}">編輯</button>
        <button type="button" data-delete-event="${event.id}">刪除</button>
      </div>
    </article>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

init();
