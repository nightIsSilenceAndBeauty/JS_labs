const DEMO_CODE = "000000";
const accounts = new Map();
let pendingAccount = null;
let currentAccount = null;

const pages = document.querySelectorAll("[data-page]");
const panels = document.querySelectorAll("[data-panel]");
const tabButtons = document.querySelectorAll("[data-tab]");
const profileForm = document.getElementById("profile-form");
const passwordForm = document.getElementById("password-form");

function showPage(id) {
  for (const page of pages) {
    page.hidden = page.id !== id;
  }

  for (const message of document.querySelectorAll("[data-message]")) {
    message.textContent = "";
  }
}

function showTab(id) {
  for (const panel of panels) {
    panel.hidden = panel.id !== id;
  }

  for (const button of tabButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.tab === id));
  }
}

function showDashboard(account) {
  currentAccount = account;
  profileForm.elements.displayName.value = account.displayName;
  profileForm.elements.contact.value = account.contact;
  showTab("profile");
  showPage("dashboard");
}

function normalizeContact(input) {
  const contact = input.trim();

  if (contact.includes("@")) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) ? contact.toLowerCase() : "";
  }

  const phone = contact.replace(/[\s()-]/g, "");
  return /^\+?[0-9]{7,15}$/.test(phone) ? phone : "";
}

function onSubmit(formId, handler) {
  const form = document.getElementById(formId);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const message = handler(new FormData(form), form);
    form.querySelector("[data-message]").textContent = message ?? "";
  });
}

for (const button of document.querySelectorAll("[data-open]")) {
  button.addEventListener("click", () => showPage(button.dataset.open));
}

for (const button of tabButtons) {
  button.addEventListener("click", () => showTab(button.dataset.tab));
}

onSubmit("register-form", (data, form) => {
  const contact = normalizeContact(data.get("contact"));
  const displayName = data.get("displayName").trim();

  if (!displayName || !contact) {
    return "Введите имя и действующую почту или телефон";
  }

  if (accounts.has(contact)) {
    return "Такой контакт уже зарегистрирован";
  }

  pendingAccount = { displayName, contact, password: data.get("password") };
  document.getElementById("verify-contact").textContent = contact;
  form.reset();
  showPage("verify");
});

onSubmit("verify-form", (data, form) => {
  if (data.get("code") !== DEMO_CODE) {
    return "Неверный код";
  }

  accounts.set(pendingAccount.contact, pendingAccount);
  showDashboard(pendingAccount);
  pendingAccount = null;
  form.reset();
});

onSubmit("login-form", (data, form) => {
  const account = accounts.get(normalizeContact(data.get("contact")));

  if (!account || account.password !== data.get("password")) {
    return "Неверный контакт или пароль";
  }

  form.reset();
  showDashboard(account);
});

onSubmit("profile-form", (data, form) => {
  const displayName = data.get("displayName").trim();

  if (!displayName) {
    return "Введите имя";
  }

  currentAccount.displayName = displayName;
  form.elements.displayName.value = displayName;
  return "Имя сохранено";
});

onSubmit("password-form", (data, form) => {
  if (data.get("currentPassword") !== currentAccount.password) {
    return "Текущий пароль неверный";
  }

  currentAccount.password = data.get("newPassword");
  form.reset();
  return "Пароль изменён";
});

document.getElementById("logout").addEventListener("click", () => {
  currentAccount = null;
  profileForm.reset();
  passwordForm.reset();
  showPage("login");
});
