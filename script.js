
const KEYS = {
  medicines: "zabota_medicines_v1",
  contacts: "zabota_contacts_v1",
  pressure: "zabota_pressure_v1",
  largeText: "zabota_large_text_v1",
  events: "zabota_health_events_v1"
};

// Получение сохранённых данных
function load(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

// Сохранение данных
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    alert("Не удалось сохранить данные. Возможно, в браузере закончилось место.");
    return false;
  }
}

// Перенос старых списков в новую версию
function migrateOldData() {
  const migrations = [
    ["pomoshnik_medicines", KEYS.medicines],
    ["pomoshnik_contacts", KEYS.contacts]
  ];

  migrations.forEach(([oldKey, newKey]) => {
    if (localStorage.getItem(newKey) !== null) return;

    try {
      const oldData = JSON.parse(localStorage.getItem(oldKey));
      if (Array.isArray(oldData)) {
        localStorage.setItem(newKey, JSON.stringify(oldData));
      }
    } catch {
      console.warn("Не удалось перенести данные:", oldKey);
    }
  });
}

// Создание уникального идентификатора
function makeId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

// Защита отображаемого текста
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// Пустой элемент списка
function emptyItem(message) {
  return '<li class="empty-state">' +
    escapeHtml(message) + '</li>';
}

// -----------------------------
// ЛЕКАРСТВА
// -----------------------------

function renderMedicines() {
  const list = document.getElementById("medList");
  const medicines = load(KEYS.medicines)
    .sort((a, b) => a.time.localeCompare(b.time));

  list.innerHTML = "";

  if (!medicines.length) {
    list.innerHTML = emptyItem(
      "Пока нет записей. Добавьте назначенные лекарства."
    );
    return;
  }

  medicines.forEach(med => {
    const li = document.createElement("li");

    li.innerHTML = `
      <div class="item-info">
        <strong>${escapeHtml(med.name)}</strong>
        <small>
          Время: ${escapeHtml(med.time)}
          ${med.dose ? " · " + escapeHtml(med.dose) : ""}
        </small>
      </div>
      <div class="item-actions">
        <button class="small-button delete-button"
          type="button"
          data-delete-med="${escapeHtml(med.id)}">
          Удалить
        </button>
      </div>
    `;

    list.appendChild(li);
  });
}

function addMedicine(event) {
  event.preventDefault();

  const name = document.getElementById("medName").value.trim();
  const time = document.getElementById("medTime").value;
  const dose = document.getElementById("medDose").value.trim();

  if (!name || !time) return;

  const medicines = load(KEYS.medicines);

  medicines.push({
    id: makeId(),
    name,
    time,
    dose
  });

  if (save(KEYS.medicines, medicines)) {
    event.target.reset();
    renderMedicines();
  }
}

function deleteMedicine(id) {
  if (!confirm("Удалить эту запись о лекарстве?")) return;

  save(
    KEYS.medicines,
    load(KEYS.medicines).filter(item => item.id !== id)
  );

  renderMedicines();
}

// -----------------------------
// КОНТАКТЫ
// -----------------------------

function renderContacts() {
  const list = document.getElementById("contactList");
  const contacts = load(KEYS.contacts);

  list.innerHTML = "";

  if (!contacts.length) {
    list.innerHTML = emptyItem(
      "Пока нет контактов. Добавьте близкого человека или врача."
    );
    return;
  }

  contacts.forEach(contact => {
    const li = document.createElement("li");

    const phone = String(contact.phone || "")
      .replace(/[^\d+*#]/g, "");

    li.innerHTML = `
      <div class="item-info">
        <strong>${escapeHtml(contact.name)}</strong>
        <small>${escapeHtml(contact.phone)}</small>
      </div>
      <div class="item-actions">
        <a class="small-button" href="tel:${escapeHtml(phone)}">
          Позвонить
        </a>
        <button class="small-button delete-button"
          type="button"
          data-delete-contact="${escapeHtml(contact.id)}">
          Удалить
        </button>
      </div>
    `;

    list.appendChild(li);
  });
}

function addContact(event) {
  event.preventDefault();

  const name = document.getElementById("contactName").value.trim();
  const phone = document.getElementById("contactPhone").value.trim();

  if (!name || !phone) return;

  const contacts = load(KEYS.contacts);

  contacts.push({
    id: makeId(),
    name,
    phone
  });

  if (save(KEYS.contacts, contacts)) {
    event.target.reset();
    renderContacts();
  }
}

function deleteContact(id) {
  if (!confirm("Удалить этот контакт?")) return;

  save(
    KEYS.contacts,
    load(KEYS.contacts).filter(item => item.id !== id)
  );

  renderContacts();
}

function callRelative() {
  const contacts = load(KEYS.contacts);

  if (!contacts.length) {
    alert(
      "Сначала добавьте близкого человека в разделе «Мои контакты»."
    );

    document.getElementById("contacts")
      .scrollIntoView({ behavior: "smooth" });

    return;
  }

  const first = contacts[0];

  const phone = String(first.phone || "")
    .replace(/[^\d+*#]/g, "");

  if (confirm("Позвонить: " + first.name + "?")) {
    window.location.href = "tel:" + phone;
  }
}

// -----------------------------
// ДНЕВНИК ДАВЛЕНИЯ
// -----------------------------

function setDefaultDate() {
  const field = document.getElementById("pressureDate");

  const now = new Date();
  now.setMinutes(
    now.getMinutes() - now.getTimezoneOffset()
  );

  field.value = now.toISOString().slice(0, 16);
}

function renderPressure() {
  const list = document.getElementById("pressureList");

  const entries = load(KEYS.pressure)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 12);

  list.innerHTML = "";

  if (!entries.length) {
    list.innerHTML = emptyItem(
      "Записей пока нет. Вы можете добавить первое измерение."
    );
    return;
  }

  entries.forEach(entry => {
    const li = document.createElement("li");

    const date = new Date(entry.date);

    const dateText = Number.isNaN(date.getTime())
      ? entry.date
      : date.toLocaleString("ru-RU");

    const pulseText = entry.pulse
      ? " · Пульс: " + escapeHtml(entry.pulse)
      : "";

    li.innerHTML = `
      <div class="item-info">
        <strong>
          ${escapeHtml(entry.systolic)} /
          ${escapeHtml(entry.diastolic)} мм рт. ст.
        </strong>
        <small>
          ${escapeHtml(dateText)}
          ${pulseText}
          ${entry.note ? " · " + escapeHtml(entry.note) : ""}
        </small>
      </div>
      <div class="item-actions">
        <button class="small-button delete-button"
          type="button"
          data-delete-pressure="${escapeHtml(entry.id)}">
          Удалить
        </button>
      </div>
    `;

    list.appendChild(li);
  });
}

function addPressure(event) {
  event.preventDefault();

  const date = document.getElementById("pressureDate").value;

  const systolic = Number(
    document.getElementById("systolic").value
  );

  const diastolic = Number(
    document.getElementById("diastolic").value
  );

  const pulseRaw = document.getElementById("pulse").value;
  const pulse = pulseRaw ? Number(pulseRaw) : "";

  const note = document.getElementById("pressureNote")
    .value.trim();

  if (!date ||
      !Number.isFinite(systolic) ||
      !Number.isFinite(diastolic)) {
    return;
  }

  if (
    systolic < 50 || systolic > 300 ||
    diastolic < 30 || diastolic > 200 ||
    (pulse !== "" &&
      (!Number.isFinite(pulse) || pulse < 20 || pulse > 250))
  ) {
    alert(
      "Проверьте введённые числа. " +
      "Если самочувствие резко ухудшилось, звоните 112 или 103."
    );
    return;
  }

  const entries = load(KEYS.pressure);

  entries.push({
    id: makeId(),
    date,
    systolic,
    diastolic,
    pulse,
    note
  });

  if (save(KEYS.pressure, entries)) {
    document.getElementById("pressureForm").reset();

    setDefaultDate();
    renderPressure();
  }
}

function deletePressure(id) {
  if (!confirm("Удалить эту запись измерения?")) return;

  save(
    KEYS.pressure,
    load(KEYS.pressure).filter(item => item.id !== id)
  );

  renderPressure();
}

// -----------------------------
// КАЛЕНДАРЬ ЗДОРОВЬЯ
// -----------------------------

function renderEvents() {
  const list = document.getElementById("eventList");

  const events = load(KEYS.events)
    .sort((a, b) => a.date.localeCompare(b.date));

  list.innerHTML = "";

  if (!events.length) {
    list.innerHTML = emptyItem(
      "Пока нет запланированных событий. Добавьте важную дату."
    );
    return;
  }

  events.forEach(event => {
    const li = document.createElement("li");
    const date = new Date(event.date);

    const dateText = Number.isNaN(date.getTime())
      ? event.date
      : date.toLocaleString("ru-RU", {
          day: "numeric",
          month: "long",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        });

    li.innerHTML = `
      <div class="item-info">
        <strong>${escapeHtml(event.title)}</strong>
        <small>🗓️ ${escapeHtml(dateText)}</small>
        ${event.place
          ? `<small>📍 ${escapeHtml(event.place)}</small>`
          : ""}
        ${event.note
          ? `<small>👜 ${escapeHtml(event.note)}</small>`
          : ""}
      </div>
      <div class="item-actions">
        <button class="small-button delete-button"
          type="button"
          data-delete-event="${escapeHtml(event.id)}">
          Удалить
        </button>
      </div>
    `;

    list.appendChild(li);
  });
}

function addEvent(event) {
  event.preventDefault();

  const title = document.getElementById("eventTitle")
    .value.trim();

  const date = document.getElementById("eventDate").value;

  const place = document.getElementById("eventPlace")
    .value.trim();

  const note = document.getElementById("eventNote")
    .value.trim();

  if (!title || !date) return;

  if (Number.isNaN(new Date(date).getTime())) {
    alert("Пожалуйста, проверьте дату и время.");
    return;
  }

  const events = load(KEYS.events);

  events.push({
    id: makeId(),
    title,
    date,
    place,
    note
  });

  if (save(KEYS.events, events)) {
    document.getElementById("eventForm").reset();
    renderEvents();
  }
}

function deleteEvent(id) {
  if (!confirm("Удалить это событие из календаря?")) return;

  save(
    KEYS.events,
    load(KEYS.events).filter(item => item.id !== id)
  );

  renderEvents();
}

// -----------------------------
// НАПОМИНАНИЯ О ЛЕКАРСТВАХ
// -----------------------------

async function enableNotifications() {
  const status = document.getElementById("notifStatus");

  if (!("Notification" in window)) {
    status.textContent =
      "Этот браузер не поддерживает уведомления. Используйте будильник телефона.";
    return;
  }

  try {
    const permission = await Notification.requestPermission();

    status.textContent = permission === "granted"
      ? "Уведомления разрешены. Напоминания проверяются, пока эта страница открыта."
      : "Уведомления не разрешены. Можно использовать будильник телефона.";

  } catch {
    status.textContent =
      "Не удалось включить уведомления. Попробуйте будильник телефона.";
  }
}

function checkMedicineTimes() {
  if (
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  const now = new Date();

  const time =
    String(now.getHours()).padStart(2, "0") + ":" +
    String(now.getMinutes()).padStart(2, "0");

  const day = now.toLocaleDateString("ru-RU");

  load(KEYS.medicines)
    .filter(med => med.time === time)
    .forEach(med => {
      const key =
        "zabota_notified_" +
        med.id + "_" + day + "_" + time;

      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");

        new Notification(
          "Напоминание из сайта «Забота рядом»",
          {
            body:
              "Проверьте своё расписание лекарств: " +
              med.name +
              (med.dose ? " · " + med.dose : "")
          }
        );
      }
    });
}

// -----------------------------
// УВЕЛИЧЕНИЕ ТЕКСТА
// -----------------------------

function toggleLargeText() {
  const enabled =
    document.body.classList.toggle("large-text");

  localStorage.setItem(
    KEYS.largeText,
    enabled ? "1" : "0"
  );

  const button = document.getElementById("fontToggle");

  button.setAttribute("aria-pressed", String(enabled));

  button.textContent = enabled
    ? "А− Обычный текст"
    : "А+ Увеличить текст";
}

// -----------------------------
// ПОДЕЛИТЬСЯ САЙТОМ
// -----------------------------

async function shareSite() {
  const status = document.getElementById("shareStatus");

  try {
    await navigator.clipboard.writeText(
      window.location.href
    );

    status.textContent =
      "Ссылка скопирована. Теперь её можно отправить близким.";

  } catch {
    status.textContent =
      "Скопируйте адрес сайта из адресной строки браузера.";
  }
}

// -----------------------------
// ЗАПУСК САЙТА
// -----------------------------

document.addEventListener("DOMContentLoaded", () => {
  migrateOldData();

  renderMedicines();
  renderContacts();
  renderPressure();
  renderEvents();

  setDefaultDate();

  // Восстановление размера текста
  if (localStorage.getItem(KEYS.largeText) === "1") {
    document.body.classList.add("large-text");

    document.getElementById("fontToggle")
      .setAttribute("aria-pressed", "true");

    document.getElementById("fontToggle").textContent =
      "А− Обычный текст";
  }

  // Приветствие в зависимости от времени суток
  const hour = new Date().getHours();

  document.getElementById("todayGreeting").textContent =
    hour < 11
      ? "Желаем вам доброго утра."
      : hour < 17
        ? "Пусть день проходит спокойно."
        : "Желаем вам тёплого и спокойного вечера.";

  // Подключение форм
  document.getElementById("medForm")
    .addEventListener("submit", addMedicine);

  document.getElementById("contactForm")
    .addEventListener("submit", addContact);

  document.getElementById("pressureForm")
    .addEventListener("submit", addPressure);

  document.getElementById("eventForm")
    .addEventListener("submit", addEvent);

  // Кнопки
  document.getElementById("callRelative")
    .addEventListener("click", callRelative);

  document.getElementById("enableNotifications")
    .addEventListener("click", enableNotifications);

  document.getElementById("fontToggle")
    .addEventListener("click", toggleLargeText);

  document.getElementById("shareSite")
    .addEventListener("click", shareSite);

  // Удаление записей
  document.addEventListener("click", event => {
    const target = event.target;

    const medId = target.dataset.deleteMed;
    const contactId = target.dataset.deleteContact;
    const pressureId = target.dataset.deletePressure;
    const eventId = target.dataset.deleteEvent;

    if (medId) deleteMedicine(medId);
    if (contactId) deleteContact(contactId);
    if (pressureId) deletePressure(pressureId);
    if (eventId) deleteEvent(eventId);
  });

  // Проверка напоминаний каждые 30 секунд
  setInterval(checkMedicineTimes, 30000);

  checkMedicineTimes();
});
