let registrationId = null;
let accessToken = null;
let refreshing = null;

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

function showDashboard(session) {
  accessToken = session.accessToken;
  profileForm.elements.displayName.value = session.user.displayName;
  profileForm.elements.contact.value = session.user.contact;
  showTab("profile");
  showPage("dashboard");
}

async function api(path, options = {}, retry = true) {
  const { method = "GET", data, auth = false } = options;
  const headers = {};

  if (data) {
    headers["Content-Type"] = "application/json";
  }

  if (auth && accessToken) {
    headers.Authorization = "Bearer " + accessToken;
  }

  const response = await fetch("/api" + path, {
    method,
    headers,
    body: data ? JSON.stringify(data) : undefined
  });

  if (auth && response.status === 401) {
    if (retry && await refreshSession()) {
      return api(path, options, false);
    }

    showPage("login");
    document.querySelector("#login-form [data-message]").textContent = "Сессия истекла, войдите снова";
  }

  if (response.status === 204) {
    return null;
  }

  const result = await response.json().catch(() => null);

  if (!response.ok || !result) {
    throw new Error(result?.error ?? "Сервер не ответил");
  }

  return result;
}

function refreshSession() {
  if (!refreshing) {
    refreshing = api("/refresh", { method: "POST" })
      .then((session) => {
        accessToken = session.accessToken;
        return session;
      })
      .catch(() => {
        accessToken = null;
        return null;
      })
      .finally(() => {
        refreshing = null;
      });
  }

  return refreshing;
}

function onSubmit(formId, handler) {
  const form = document.getElementById(formId);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button[type=submit]");
    const status = form.querySelector("[data-message]");
    button.disabled = true;
    status.textContent = "";

    try {
      const data = Object.fromEntries(new FormData(form));
      status.textContent = (await handler(data, form)) ?? "";
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

for (const button of document.querySelectorAll("[data-open]")) {
  button.addEventListener("click", () => showPage(button.dataset.open));
}

for (const button of tabButtons) {
  button.addEventListener("click", () => showTab(button.dataset.tab));
}

onSubmit("register-form", async (data, form) => {
  const result = await api("/register", { method: "POST", data });
  registrationId = result.registrationId;
  document.getElementById("verify-contact").textContent = data.contact.trim();
  form.reset();
  showPage("verify");
});

onSubmit("verify-form", async (data, form) => {
  const session = await api("/verify", {
    method: "POST",
    data: { registrationId, code: data.code }
  });
  registrationId = null;
  form.reset();
  showDashboard(session);
});

onSubmit("login-form", async (data, form) => {
  const session = await api("/login", { method: "POST", data });
  form.reset();
  showDashboard(session);
});

onSubmit("profile-form", async (data, form) => {
  const profile = await api("/profile", {
    method: "PATCH",
    data: { displayName: data.displayName },
    auth: true
  });
  form.elements.displayName.value = profile.displayName;
  return "Имя сохранено";
});

onSubmit("password-form", async (data, form) => {
  await api("/password", { method: "PATCH", data, auth: true });
  form.reset();
  return "Пароль изменён";
});

document.getElementById("logout").addEventListener("click", async () => {
  try {
    await refreshing;
    await api("/logout", { method: "POST", auth: true });
    accessToken = null;
    profileForm.reset();
    passwordForm.reset();
    showPage("login");
  } catch (error) {
    document.querySelector("#dashboard section:not([hidden]) [data-message]").textContent = error.message;
  }
});

refreshSession().then((session) => {
  if (session) {
    showDashboard(session);
  }
});
