const auth = document.getElementById("auth");
const workspace = document.getElementById("workspace");
const statusMessage = document.getElementById("status");
const pendingMessage = document.getElementById("pending");
const historyList = document.getElementById("history");
const notesList = document.getElementById("notes");
const authForm = document.getElementById("auth-form");
const chatForm = document.getElementById("chat-form");
const notesForm = document.getElementById("notes-form");
const historyLimit = 10;
let session = null;

async function api(path, method = "GET", data) {
  const response = await fetch("/api/" + path, {
    method,
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined
  });
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok) {
    throw Object.assign(new Error(result.error), { status: response.status });
  }
  return result;
}

function showLogin() {
  session = null;
  workspace.hidden = true;
  auth.hidden = false;
  pendingMessage.hidden = true;
  historyList.replaceChildren();
  notesList.replaceChildren();
  chatForm.reset();
  notesForm.reset();
}

function reportError(error) {
  if (error.status === 401 && session) showLogin();
  statusMessage.textContent = error.message || "Не удалось выполнить запрос";
}

function appendText(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
}

function renderHistory(turns) {
  historyList.replaceChildren();
  for (const turn of turns) {
    const item = document.createElement("li");
    appendText(item, "strong", "Вы");
    appendText(item, "p", turn.question);
    appendText(item, "strong", "Модель");
    appendText(item, "p", turn.answer);
    if (turn.sources.length) {
      appendText(item, "small", "Заметки: " + turn.sources.join(", "));
    }
    historyList.append(item);
  }
}

function renderNotes(notes) {
  notesList.replaceChildren();
  for (const note of notes) {
    const item = document.createElement("li");
    appendText(item, "strong", note.title);
    appendText(item, "p", note.body);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Удалить";
    remove.dataset.noteId = note.id;
    item.append(remove);
    notesList.append(item);
  }
}

async function showWorkspace(user) {
  const current = { turns: [], notes: [] };
  session = current;
  const [turns, notes] = await Promise.all([api("history"), api("notes")]);
  if (session !== current) return;
  current.turns = turns;
  current.notes = notes;
  document.getElementById("username").textContent = user.username;
  renderHistory(turns);
  renderNotes(current.notes);
  auth.hidden = true;
  workspace.hidden = false;
}

function onSubmit(form, handler) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const current = session;
    const buttons = form.querySelectorAll("button[type=submit]");
    for (const button of buttons) button.disabled = true;
    statusMessage.textContent = "";
    try {
      const data = Object.fromEntries(new FormData(form));
      await handler(data, { current, submitter: event.submitter });
    } catch (error) {
      if (form === authForm || session === current) reportError(error);
    } finally {
      for (const button of buttons) button.disabled = false;
    }
  });
}

onSubmit(authForm, async (data, { submitter }) => {
  const user = await api(submitter?.value || "login", "POST", data);
  authForm.reset();
  await showWorkspace(user);
});

onSubmit(chatForm, async (data, { current }) => {
  pendingMessage.hidden = false;
  try {
    const turn = await api("chat", "POST", data);
    if (session !== current) return;
    current.turns = [...current.turns, turn].slice(-historyLimit);
    renderHistory(current.turns);
    chatForm.reset();
  } finally {
    if (session === current) pendingMessage.hidden = true;
  }
});

onSubmit(notesForm, async (data, { current }) => {
  const note = await api("notes", "POST", data);
  if (session !== current) return;
  current.notes.unshift(note);
  renderNotes(current.notes);
  notesForm.reset();
});

notesList.addEventListener("click", async (event) => {
  const button = event.target.closest?.("button[data-note-id]");
  const current = session;
  if (!button || !current) return;

  const noteId = Number(button.dataset.noteId);
  statusMessage.textContent = "";
  button.disabled = true;
  try {
    await api("notes/" + noteId, "DELETE");
    if (session !== current) return;
    current.notes = current.notes.filter((note) => note.id !== noteId);
    renderNotes(current.notes);
  } catch (error) {
    if (session === current) reportError(error);
  } finally {
    button.disabled = false;
  }
});

document.getElementById("logout").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  statusMessage.textContent = "";
  try {
    await api("logout", "POST");
    showLogin();
  } catch (error) {
    reportError(error);
  } finally {
    button.disabled = false;
  }
});

api("me").then(showWorkspace).catch((error) => {
  showLogin();
  if (error.status !== 401) reportError(error);
});
