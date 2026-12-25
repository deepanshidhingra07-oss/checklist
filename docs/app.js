
// CHECKMATE - Weekly Tracker

const STORAGE_KEY = "checkmate-data";

const savedData = JSON.parse(
    localStorage.getItem(STORAGE_KEY) || "null"
);

let goals = (savedData?.goals ?? [
    { id: 1, name: "LEETCODE" },
    { id: 2, name: "UPSC" },
    { id: 3, name: "EXERCISE" },
    { id: 4, name: "READING" }
]).map(goal => ({
    ...goal,
    days: goal.days ?? [0, 1, 2, 3, 4, 5, 6]
}));

let completedTasks = savedData?.completedTasks ?? {};
let journalEntries = savedData?.journalEntries ?? {};
let weekOffset = 0;

const tableHeader = document.getElementById("tableHeader");
const tableBody = document.getElementById("tableBody");

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// DATE FUNCTIONS

function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function getWeekDates(offset = 0) {
    const today = new Date();

    const monday = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
    );

    const day = monday.getDay();

    monday.setDate(
        monday.getDate() - (day === 0 ? 6 : day - 1)
        + offset * 7
    );

    return Array.from({ length: 7 }, (_, i) => {
        const date = new Date(monday);
        date.setDate(monday.getDate() + i);
        return date;
    });
}

function formatDate(date) {
    return date.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short"
    });
}

function getDayIndex(date) {
    return (date.getDay() + 6) % 7;
}

// MIGRATE OLD CHECKBOX DATA

const initialWeek = getWeekDates(0);

Object.entries(completedTasks).forEach(([key, value]) => {
    const match = key.match(/^([0-6])-(\d+)$/);

    if (match) {
        const dayIndex = Number(match[1]);
        const goalId = match[2];

        const newKey = `${dateKey(initialWeek[dayIndex])}-${goalId}`;

        completedTasks[newKey] = value;
        delete completedTasks[key];
    }
});

// SAVE DATA
function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
        goals,
        completedTasks,
        journalEntries
    }));
}

// RENDER TABLE

function renderTable() {
    const dates = getWeekDates(weekOffset);

    const start = dates[0];
    const end = dates[6];

    document.getElementById("weekLabel").textContent =
        `${start.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short"
        })} – ${end.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        })}`;

    tableHeader.innerHTML = `<th class="date-column">DATE</th>`;

    goals.forEach(goal => {
        tableHeader.innerHTML += `
            <th>
                ${goal.name}
                <div>
                    <button class="goal-action"
                        data-action="rename"
                        data-id="${goal.id}">✏️</button>

                    <button class="goal-action"
                        data-action="schedule"
                        data-id="${goal.id}">📅</button>

                    <button class="goal-action"
                        data-action="delete"
                        data-id="${goal.id}">🗑️</button>
                </div>
            </th>
        `;
    });

    tableBody.innerHTML = "";

    dates.forEach(date => {
        const keyDate = dateKey(date);
        const dayIndex = getDayIndex(date);

        const row = document.createElement("tr");

        row.innerHTML = `<td>${formatDate(date)}</td>`;

        goals.forEach(goal => {
            if (!goal.days.includes(dayIndex)) {
                row.innerHTML += `<td>—</td>`;
                return;
            }

            const key = `${keyDate}-${goal.id}`;

            row.innerHTML += `
                <td>
                    <input type="checkbox"
                        data-key="${key}"
                        ${completedTasks[key] ? "checked" : ""}>
                </td>
            `;
        });

        tableBody.appendChild(row);
    });

    saveData();
    updateProgress();
}

// ADD GOAL

document.getElementById("addGoalBtn")
.addEventListener("click", () => {
    const name = prompt("Enter your new goal:");

    if (!name || !name.trim()) return;

    goals.push({
        id: Date.now(),
        name: name.trim().toUpperCase(),
        days: [0, 1, 2, 3, 4, 5, 6]
    });

    renderTable();
});


// WEEKDAY SELECTOR

function showScheduleEditor(goal) {
    const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    let selectedDays = [...goal.days];

    const overlay = document.createElement("div");
    overlay.id = "scheduleOverlay";

    overlay.style.cssText = `
        position: fixed;
        inset: 0;
        background: rgba(0,0,0,0.65);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 9999;
        padding: 20px;
    `;

    const modal = document.createElement("div");

    modal.style.cssText = `
        background: white;
        color: #222;
        padding: 25px;
        border-radius: 16px;
        width: 100%;
        max-width: 380px;
        font-family: Arial, sans-serif;
        box-shadow: 0 10px 40px rgba(0,0,0,0.25);
    `;

    modal.innerHTML = `
        <h2 style="margin-top:0;">Choose your days</h2>
        <p style="color:#666;">${goal.name}</p>

        <div id="weekdayButtons" style="
            display:grid;
            grid-template-columns:repeat(4,1fr);
            gap:8px;
            margin:20px 0;
        "></div>

        <p id="selectedCount" style="color:#666;font-size:13px;"></p>

        <div style="display:flex;gap:10px;margin-top:20px;">
            <button id="cancelSchedule" style="
                flex:1;padding:11px;border:1px solid #ccc;
                border-radius:8px;background:white;cursor:pointer;
            ">Cancel</button>

            <button id="saveSchedule" style="
                flex:1;padding:11px;border:0;
                border-radius:8px;background:#222;
                color:white;cursor:pointer;
            ">Save</button>
        </div>
    `;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const buttonsContainer = modal.querySelector("#weekdayButtons");
    const countLabel = modal.querySelector("#selectedCount");

    function renderDays() {
        buttonsContainer.innerHTML = "";

        weekdays.forEach((day, index) => {
            const isSelected = selectedDays.includes(index);

            const button = document.createElement("button");

            button.textContent = day;

            button.style.cssText = `
                padding:12px 5px;
                border-radius:8px;
                border:1px solid ${isSelected ? "#222" : "#ddd"};
                background:${isSelected ? "#222" : "white"};
                color:${isSelected ? "white" : "#222"};
                cursor:pointer;
                font-weight:600;
            `;

            button.addEventListener("click", () => {
                if (selectedDays.includes(index)) {
                    selectedDays = selectedDays.filter(day => day !== index);
                } else {
                    selectedDays.push(index);
                }

                selectedDays.sort((a, b) => a - b);
                renderDays();
            });

            buttonsContainer.appendChild(button);
        });

        countLabel.textContent =
            `${selectedDays.length} of 7 days selected`;
    }

    modal.querySelector("#cancelSchedule").addEventListener("click", () => {
        overlay.remove();
    });

    modal.querySelector("#saveSchedule").addEventListener("click", () => {
        goal.days = [...selectedDays];
        saveData();
        overlay.remove();
        renderTable();
    });

    renderDays();
}

// RENAME, SCHEDULE AND DELETE

tableHeader.addEventListener("click", event => {
    const button = event.target.closest(".goal-action");

    if (!button) return;

    const id = Number(button.dataset.id);
    const goal = goals.find(g => g.id === id);

    if (!goal) return;

    if (button.dataset.action === "rename") {
        const newName = prompt("New goal name:", goal.name);

        if (!newName || !newName.trim()) return;

        goal.name = newName.trim().toUpperCase();
    }

    if (button.dataset.action === "schedule") {
    showScheduleEditor(goal);
    return;
}
    if (button.dataset.action === "delete") {
        const confirmDelete = confirm(`Delete ${goal.name}?`);

        if (!confirmDelete) return;

        goals = goals.filter(g => g.id !== id);

        Object.keys(completedTasks).forEach(key => {
            if (key.endsWith(`-${id}`)) {
                delete completedTasks[key];
            }
        });
    }

    renderTable();
});

// CHECKBOX CHANGES

tableBody.addEventListener("change", event => {
    if (event.target.type !== "checkbox") return;

    completedTasks[event.target.dataset.key] =
        event.target.checked;

    saveData();
    updateProgress();
});

// WEEK NAVIGATION

document.getElementById("prevWeek")
.addEventListener("click", () => {
    weekOffset--;
    renderTable();
});

document.getElementById("nextWeek")
.addEventListener("click", () => {
    weekOffset++;
    renderTable();
});

// CHECK IF A DAY IS COMPLETE

function isDayComplete(date) {
    const dateObject = new Date(date + "T00:00:00");
    const dayIndex = getDayIndex(dateObject);

    const scheduledGoals = goals.filter(goal =>
        goal.days.includes(dayIndex)
    );

    if (scheduledGoals.length === 0) return false;

    return scheduledGoals.every(goal =>
        completedTasks[`${date}-${goal.id}`] === true
    );
}

// WEEKLY PROGRESS

function updateProgress() {
    const dates = getWeekDates(weekOffset);

    let total = 0;
    let completed = 0;

    dates.forEach(date => {
        const keyDate = dateKey(date);
        const dayIndex = getDayIndex(date);

        goals.forEach(goal => {
            if (!goal.days.includes(dayIndex)) return;

            total++;

            const key = `${keyDate}-${goal.id}`;

            if (completedTasks[key]) completed++;
        });
    });

    const percentage = total
        ? Math.round((completed / total) * 100)
        : 0;

    document.getElementById("weeklyProgress")
        .textContent = percentage + "%";

    updateStreaks();
}

// STREAK CALCULATOR

function updateStreaks() {

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Check whether a goal is scheduled on this date

    function hasScheduledGoals(date) {
        const dayIndex = getDayIndex(date);

        return goals.some(goal =>
            goal.days.includes(dayIndex)
        );
    }

    // Move backwards to the previous scheduled day

    function getPreviousScheduledDay(date) {
        const previous = new Date(date);

        for (let i = 0; i < 7; i++) {
            previous.setDate(previous.getDate() - 1);

            if (hasScheduledGoals(previous)) {
                return previous;
            }
        }

        return null;
    }

    // CURRENT STREAK

    let current = 0;
    let checkDate = new Date(today);

    // If today has no scheduled goals, skip to the
    // most recent scheduled day.

    if (!hasScheduledGoals(checkDate)) {
        checkDate = getPreviousScheduledDay(checkDate);
    }

    // Count backwards until an incomplete scheduled day.

    for (let i = 0; i < 3650 && checkDate; i++) {

        if (!isDayComplete(dateKey(checkDate))) {
            break;
        }

        current++;

        checkDate = getPreviousScheduledDay(checkDate);
    }

    // LONGEST STREAK

    const storedDates = Object.keys(completedTasks)
        .map(key => key.slice(0, 10))
        .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date))
        .sort();

    let longest = 0;
    let streak = 0;

    if (storedDates.length > 0) {

        const startDate = new Date(
            storedDates[0] + "T00:00:00"
        );

        const endDate = new Date(today);

        while (startDate <= endDate) {

            if (hasScheduledGoals(startDate)) {

                if (isDayComplete(dateKey(startDate))) {
                    streak++;
                } else {
                    streak = 0;
                }

                longest = Math.max(longest, streak);
            }

            startDate.setDate(startDate.getDate() + 1);
        }
    }

    document.getElementById("currentStreak")
        .textContent = `🔥 ${current} Days`;

    document.getElementById("longestStreak")
        .textContent = `🏆 ${longest} Days`;
}


// STREAK CALCULATOR - SCHEDULE AWARE

function updateStreaks() {

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Check whether any goals are scheduled on a date

    function hasScheduledGoals(date) {
        const dayIndex = getDayIndex(date);

        return goals.some(goal =>
            goal.days.includes(dayIndex)
        );
    }

    // Find the previous date that has scheduled goals

    function previousScheduledDate(date) {
        const previous = new Date(date);

        do {
            previous.setDate(previous.getDate() - 1);
        } while (!hasScheduledGoals(previous));

        return previous;
    }

    // CURRENT STREAK

    let current = 0;
    let checkDate = new Date(today);

    // If today is incomplete or has no scheduled goals,
    // preserve the previous scheduled-day streak.

    if (
        !hasScheduledGoals(checkDate) ||
        !isDayComplete(dateKey(checkDate))
    ) {
        checkDate = previousScheduledDate(checkDate);
    }

    while (
        hasScheduledGoals(checkDate) &&
        isDayComplete(dateKey(checkDate))
    ) {
        current++;

        checkDate = previousScheduledDate(checkDate);
    }

    // LONGEST STREAK

    const storedDates = Object.keys(completedTasks)
        .map(key => key.slice(0, 10))
        .filter(date => /^\d{4}-\d{2}-\d{2}$/.test(date))
        .sort();

    let longest = 0;
    let streak = 0;

    if (storedDates.length > 0) {

        const firstDate = new Date(storedDates[0] + "T00:00:00");
        const endDate = new Date(today);

        let date = new Date(firstDate);

        while (date <= endDate) {

            if (hasScheduledGoals(date)) {

                if (isDayComplete(dateKey(date))) {
                    streak++;
                } else {
                    streak = 0;
                }

                longest = Math.max(longest, streak);
            }

            date.setDate(date.getDate() + 1);
        }
    }

    document.getElementById("currentStreak")
        .textContent = `🔥 ${current} Days`;

    document.getElementById("longestStreak")
        .textContent = `🏆 ${longest} Days`;
}

// DAILY JOURNAL
const journalDate = document.getElementById("journalDate");
const journalEntry = document.getElementById("journalEntry");
const saveJournalBtn = document.getElementById("saveJournalBtn");
const journalStatus = document.getElementById("journalStatus");

function loadJournal() {
    const selectedDate = journalDate.value;

    journalEntry.value = journalEntries[selectedDate] || "";
    journalStatus.textContent = "";
}

journalDate.value = dateKey(new Date());

journalDate.addEventListener("change", loadJournal);

saveJournalBtn.addEventListener("click", () => {
    const selectedDate = journalDate.value;
    const entry = journalEntry.value.trim();

    if (!selectedDate) {
        journalStatus.textContent = "Please select a date.";
        return;
    }

    journalEntries[selectedDate] = entry;
    saveData();

    journalStatus.textContent = "Saved successfully! ✓";
});

loadJournal();
// JOURNAL HISTORY

const historyBtn = document.getElementById("historyBtn");
const journalHistory = document.getElementById("journalHistory");

historyBtn.addEventListener("click", () => {
    const dates = Object.keys(journalEntries)
        .filter(date => journalEntries[date].trim() !== "")
        .sort((a, b) => b.localeCompare(a));

    if (journalHistory.style.display === "none") {
        journalHistory.style.display = "block";

        if (dates.length === 0) {
            journalHistory.innerHTML = "<p>No journal entries yet.</p>";
            return;
        }

        journalHistory.innerHTML = dates.map(date => `
            <button class="history-date" data-date="${date}">
                📅 ${date}
            </button>
        `).join("");
    } else {
        journalHistory.style.display = "none";
    }
});

journalHistory.addEventListener("click", (event) => {
    const button = event.target.closest(".history-date");

    if (!button) return;

    journalDate.value = button.dataset.date;
    loadJournal();

    journalHistory.style.display = "none";
});
// AUTOMATIC DAILY RESET AT MIDNIGHT

let activeJournalDate = dateKey(new Date());

setInterval(() => {
    const currentDate = dateKey(new Date());

    if (currentDate !== activeJournalDate) {
        activeJournalDate = currentDate;

        journalDate.value = currentDate;
        loadJournal();
    }
}, 30000);
// INITIALIZE

renderTable();
// DARK MODE TOGGLE

const themeToggle = document.getElementById("themeToggle");

// Load saved theme
const savedTheme = localStorage.getItem("checkmate-theme");

if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
    themeToggle.textContent = "☀️ Light Mode";
}

themeToggle.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");

    const isDark = document.body.classList.contains("dark-mode");

    themeToggle.textContent = isDark
        ? "☀️ Light Mode"
        : "🌙 Dark Mode";

    localStorage.setItem(
        "checkmate-theme",
        isDark ? "dark" : "light"
    );
});
