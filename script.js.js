/* ===== Хранилище данных (localStorage) ===== */
const MED_KEY = "pomoshnik_medicines";
const CONTACT_KEY = "pomoshnik_contacts";

function load(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch (e) {
    return [];
  }
}
function save(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

/* ===== ЛЕКАРСТВА ===== */
function renderMedicines() {
  const list = document.getElementById("medList");
  const meds = load(MED_KEY);
  list.innerHTML = "";

  if (meds.length === 0) {
    list.innerHTML = '<li class="hint" style="justify-content:center;">Пока нет лекарств. Добавьте первое 👇</li>';
    return;
  }

  meds
    .slice()
    .sort((a, b) => a.time.localeCompare(b.time))
    .forEach(med => {
      const li = document.createElement("li");
      li.innerHTML = `
        <div class="item-info">
          <strong>${escapeHtml(med.name)}</strong>
          <small>⏰ ${med.time}${med.dose ? " · " + escapeHtml(med.dose) : ""}</small>
        </div>
        <div class="item-actions">
          <button class="btn-delete" onclick="deleteMedicine('${med.id}')">🗑 Удалить</button>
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

  const meds = load(MED_KEY);
  meds.push({ id: Date.now().toString(), name, time, dose });
  save(MED_KEY, meds);

  document.getElementById("medForm").reset();
  renderMedicines();
  requestNotifications();
}

function deleteMedicine(id) {
  const meds = load(MED_KEY).filter(m => m.id !== id);
  save(MED_KEY, meds);
  renderMedicines();
}

/* ===== КОНТАКТЫ ===== */
function renderContacts() {
  const list = document.getElementById("contactList");
  const contacts = load(CONTACT_KEY);
  list.innerHTML = "";

  if (contacts.length === 0) {
    list.innerHTML = '<li class="hint" style="justify-content:center;">Пока нет контактов. Добавьте врача или близкого 👇</li>';
    return;
  }

  contacts.forEach(c => {
    const li = document.createElement("li");
    const phoneClean = c.phone.replace(/[^\d+]/g, "");
    li.innerHTML = `
      <div class="item-info">
        <strong>${escapeHtml(c.name)}</strong>
        <small>📱 ${escapeHtml(c.phone)}</small>
      </div>
      <div class="item-actions">
        <a class="btn-call" href="tel:${phoneClean}">📞 Позвонить</a>
        <button class="btn-delete" onclick="deleteContact('${c.id}')">🗑</button>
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

  const contacts = load(CONTACT_KEY);
  contacts.push({ id: Date.now().toString(), name, phone });
  save(CONTACT_KEY, contacts);

  document.getElementById("contactForm").reset();
  renderContacts();
}

function deleteContact(id) {
  const contacts = load(CONTACT_KEY).filter(c => c.id !== id);
  save(CONTACT_KEY, contacts);
  renderContacts();
}

/* ===== ЭКСТРЕННАЯ ПОМОЩЬ ===== */
function emergencyCall() {
  const contacts = load(CONTACT_KEY);
  if (contacts.length === 0) {
    alert("Сначала добавьте хотя бы один контакт близкого человека в разделе «Мои контакты».");
    return;
  }
  const first = contacts[0];
  const phoneClean = first.phone.replace(/[^\d+]/g, "");
  if (confirm(`Позвонить: ${first.name} (${first.phone})?`)) {
    window.location.href = "tel:" + phoneClean;
  }
}

function emergencySMS() {
  const contacts = load(CONTACT_KEY);
  if (contacts.length === 0) {
    alert("Сначала добавьте хотя бы один контакт близкого человека в разделе «Мои контакты».");
    return;
  }
  const first = contacts[0];
  const phoneClean = first.phone.replace(/[^\d+]/g, "");
  const text = encodeURIComponent("Мне нужна помощь. Перезвоните, пожалуйста.");
  if (confirm(`Отправить SMS: ${first.name} (${first.phone})?`)) {
    window.location.href = `sms:${phoneClean}?body=${text}`;
  }
}

function callAmbulance() {
  if (confirm("Позвонить в скорую помощь по номеру 103?")) {
    window.location.href = "tel:103";
  }
}

/* ===== НАПОМИНАНИЯ ===== */
function requestNotifications() {
  const status = document.getElementById("notifStatus");
  if (!("Notification" in window)) {
    status.textContent = "Ваш браузер не поддерживает напоминания. Сайт будет показывать время приёма на экране.";
    return;
  }
  if (Notification.permission === "granted") {
    status.textContent = "🔔 Напоминания включены.";
    return;
  }
  if (Notification.permission === "denied") {
    status.textContent = "Напоминания заблокированы в браузере. Разрешите уведомления в настройках.";
    return;
  }
  Notification.requestPermission().then(perm => {
    if (perm === "granted") {
      status.textContent = "🔔 Напоминания включены.";
    } else {
      status.textContent = "Напоминания не включены. Время приёма всегда видно в списке.";
    }
  });
}

function checkMedicines() {
  const meds = load(MED_KEY);
  if (meds.length === 0) return;

  const now = new Date();
  const currentTime = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");

  meds.forEach(med => {
    if (med.time === currentTime) {
      const key = "notified_" + med.id + "_" + now.toDateString() + "_" + currentTime;
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "1");
        notify(`Пора принять лекарство: ${med.name}`, med.dose ? `Дозировка: ${med.dose}` : "Не забудьте про лекарство!");
      }
    }
  });
}

function notify(title, body) {
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body: body, icon: "icon-192.png" });
  } else {
    alert(title + "\n" + body);
  }
}

/* ===== ПОДЕЛИТЬСЯ / QR ===== */
function shareSite() {
  const url = window.location.href;
  if (navigator.share) {
    navigator.share({
      title: "Персональный помощник",
      text: "Сайт-помощник для пожилых: лекарства, врач и экстренная помощь.",
      url: url
    }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(() => {
      alert("Ссылка скопирована! Отправьте её в WhatsApp, Telegram или SMS.");
    }).catch(() => {
      prompt("Скопируйте ссылку:", url);
    });
  } else {
    prompt("Скопируйте ссылку:", url);
  }
}

let qrShown = false;
function toggleQR() {
  const box = document.getElementById("qrBox");
  const url = window.location.href;

  if (qrShown) {
    box.style.display = "none";
    qrShown = false;
    return;
  }

  box.style.display = "block";
  qrShown = true;

  const qrContainer = document.getElementById("qrcode");
  qrContainer.innerHTML = "";
  document.getElementById("qrUrl").textContent = url;

  if (typeof QRCode !== "undefined") {
    new QRCode(qrContainer, {
      text: url,
      width: 220,
      height: 220,
      colorDark: "#1c1c1c",
      colorLight: "#ffffff"
    });
  } else {
    qrContainer.innerHTML = '<p class="hint">QR-код недоступен без интернета. Скопируйте ссылку выше.</p>';
  }
}

/* ===== Утилиты ===== */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* ===== Запуск ===== */
document.addEventListener("DOMContentLoaded", () => {
  renderMedicines();
  renderContacts();
  setInterval(checkMedicines, 30000);
  checkMedicines();
});