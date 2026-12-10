import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import express from "express";
import pg from "pg";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const app = express();
const deriveKey = promisify(scrypt);
const verificationCode = "000000";

app.use(express.json({ limit: "8kb" }));

function sendError(response, status, message) {
  return response.status(status).json({ error: message });
}

function normalizeContact(input) {
  if (typeof input !== "string") {
    return "";
  }

  const contact = input.trim();

  if (contact.includes("@")) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) ? contact.toLowerCase() : "";
  }

  const phone = contact.replace(/[\s()-]/g, "");
  return /^\+?[0-9]{7,15}$/.test(phone) ? phone : "";
}

function validPassword(password) {
  return typeof password === "string" && password.length >= 6 && password.length <= 128;
}

function tokenHash(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await deriveKey(password, salt, 64);
  return [salt, key.toString("hex")].join(":");
}

async function matchesPassword(password, hash) {
  const [salt, key] = hash.split(":");
  const expected = Buffer.from(key, "hex");
  const actual = await deriveKey(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

function publicUser(user) {
  return { id: user.id, displayName: user.display_name, contact: user.contact };
}

async function createSession(user) {
  const token = randomBytes(32).toString("hex");
  await db.query("INSERT INTO sessions (token_hash, user_id) VALUES ($1, $2)", [tokenHash(token), user.id]);
  return { token, user: publicUser(user) };
}

async function requireSession(request, response, next) {
  const authorization = request.get("authorization") ?? "";
  const match = /^Bearer ([0-9a-f]{64})$/i.exec(authorization);

  if (!match) {
    return sendError(response, 401, "Сначала войдите");
  }

  const hash = tokenHash(match[1]);
  const { rows: [session] } = await db.query(
    "SELECT user_id FROM sessions WHERE token_hash = $1 AND expires_at > now()",
    [hash]
  );

  if (!session) {
    return sendError(response, 401, "Сначала войдите");
  }

  request.session = { userId: session.user_id, tokenHash: hash };
  next();
}

app.post("/api/register", async (request, response) => {
  const { displayName, contact, password } = request.body ?? {};
  const name = typeof displayName === "string" ? displayName.trim() : "";
  const normalized = normalizeContact(contact);

  if (!name || !normalized || !validPassword(password)) {
    return sendError(response, 400, "Введите имя, контакт и пароль длиной от 6 до 128 символов");
  }

  const registrationId = randomBytes(32).toString("hex");
  const { rowCount } = await db.query(
    "INSERT INTO users (display_name, contact, password_hash, registration_hash) " +
    "VALUES ($1, $2, $3, $4) ON CONFLICT (contact) DO UPDATE SET " +
    "display_name = EXCLUDED.display_name, password_hash = EXCLUDED.password_hash, " +
    "registration_hash = EXCLUDED.registration_hash WHERE users.registration_hash IS NOT NULL",
    [name, normalized, await hashPassword(password), tokenHash(registrationId)]
  );

  if (rowCount === 0) {
    return sendError(response, 409, "Контакт уже зарегистрирован");
  }

  response.status(201).json({ registrationId });
});

app.post("/api/verify", async (request, response) => {
  const { registrationId, code } = request.body ?? {};

  if (typeof registrationId !== "string" || code !== verificationCode) {
    return sendError(response, 400, "Неверный код или номер регистрации");
  }

  const { rows: [user] } = await db.query(
    "UPDATE users SET registration_hash = NULL WHERE registration_hash = $1 " +
    "RETURNING id, display_name, contact",
    [tokenHash(registrationId)]
  );

  if (!user) {
    return sendError(response, 400, "Регистрация не найдена или уже подтверждена");
  }

  response.json(await createSession(user));
});

app.post("/api/login", async (request, response) => {
  const { contact, password } = request.body ?? {};
  const normalized = normalizeContact(contact);

  if (!normalized || !validPassword(password)) {
    return sendError(response, 401, "Неверный контакт или пароль");
  }

  const { rows: [user] } = await db.query(
    "SELECT id, display_name, contact, password_hash FROM users " +
    "WHERE contact = $1 AND registration_hash IS NULL",
    [normalized]
  );

  if (!user || !(await matchesPassword(password, user.password_hash))) {
    return sendError(response, 401, "Неверный контакт или пароль");
  }

  response.json(await createSession(user));
});

app.get("/api/profile", requireSession, async (request, response) => {
  const { rows: [user] } = await db.query(
    "SELECT id, display_name, contact FROM users WHERE id = $1",
    [request.session.userId]
  );
  response.json(publicUser(user));
});

app.patch("/api/profile", requireSession, async (request, response) => {
  const { displayName } = request.body ?? {};
  const name = typeof displayName === "string" ? displayName.trim() : "";

  if (!name) {
    return sendError(response, 400, "Введите имя");
  }

  const { rows: [user] } = await db.query(
    "UPDATE users SET display_name = $1 WHERE id = $2 RETURNING id, display_name, contact",
    [name, request.session.userId]
  );
  response.json(publicUser(user));
});

app.patch("/api/password", requireSession, async (request, response) => {
  const { currentPassword, newPassword } = request.body ?? {};

  if (!validPassword(currentPassword) || !validPassword(newPassword)) {
    return sendError(response, 400, "Введите оба пароля длиной от 6 до 128 символов");
  }

  const { rows: [user] } = await db.query(
    "SELECT password_hash FROM users WHERE id = $1",
    [request.session.userId]
  );

  if (!user || !(await matchesPassword(currentPassword, user.password_hash))) {
    return sendError(response, 400, "Текущий пароль неверный");
  }

  const { rowCount } = await db.query(
    "UPDATE users SET password_hash = $1 WHERE id = $2 AND password_hash = $3",
    [await hashPassword(newPassword), request.session.userId, user.password_hash]
  );

  if (rowCount === 0) {
    return sendError(response, 409, "Пароль уже изменился");
  }

  response.sendStatus(204);
});

app.post("/api/logout", requireSession, async (request, response) => {
  await db.query("DELETE FROM sessions WHERE token_hash = $1", [request.session.tokenHash]);
  response.sendStatus(204);
});

app.use((error, _request, response, _next) => {
  if (error.status === 400 || error.status === 413) {
    return sendError(response, error.status, "Некорректный запрос");
  }

  console.error(error.message);
  sendError(response, 500, "Ошибка сервера");
});

await db.query(await readFile(new URL("./schema.sql", import.meta.url), "utf8"));
app.listen(3000, "0.0.0.0", () => console.log("API запущен на порту 3000"));
