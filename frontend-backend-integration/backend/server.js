import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import express from "express";
import pg from "pg";

const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const app = express();
const deriveKey = promisify(scrypt);
const verificationCode = "000000";
const accessSeconds = 15 * 60;
const refreshSeconds = 7 * 24 * 60 * 60;
const refreshCookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.COOKIE_SECURE === "true",
  path: "/api"
};

app.use(express.json({ limit: "8kb" }));
app.use("/api", (_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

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

function newTokens() {
  return {
    accessToken: randomBytes(32).toString("hex"),
    refreshToken: randomBytes(32).toString("hex")
  };
}

function sendSession(response, user, tokens) {
  response.cookie("refresh_token", tokens.refreshToken, { ...refreshCookie, maxAge: refreshSeconds * 1000 });
  return response.json({ accessToken: tokens.accessToken, user: publicUser(user) });
}

async function createSession(response, user) {
  const tokens = newTokens();
  await db.query(
    "INSERT INTO sessions (access_hash, refresh_hash, user_id, access_expires_at, refresh_expires_at) " +
    "VALUES ($1, $2, $3, now() + $4::integer * interval '1 second', now() + $5::integer * interval '1 second')",
    [tokenHash(tokens.accessToken), tokenHash(tokens.refreshToken), user.id, accessSeconds, refreshSeconds]
  );
  return sendSession(response, user, tokens);
}

function getAccessToken(request) {
  const authorization = request.get("authorization") ?? "";
  return /^Bearer ([0-9a-f]{64})$/i.exec(authorization)?.[1];
}

function getRefreshToken(request) {
  return /(?:^|;\s*)refresh_token=([0-9a-f]{64})(?:;|$)/.exec(request.get("cookie") ?? "")?.[1];
}

async function requireSession(request, response, next) {
  const token = getAccessToken(request);

  if (!token) {
    return sendError(response, 401, "Сначала войдите");
  }

  const { rows: [session] } = await db.query(
    "SELECT user_id FROM sessions WHERE access_hash = $1 AND access_expires_at > now()",
    [tokenHash(token)]
  );

  if (!session) {
    return sendError(response, 401, "Сначала войдите");
  }

  request.userId = session.user_id;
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

  await createSession(response, user);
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

  await createSession(response, user);
});

app.post("/api/refresh", async (request, response) => {
  const refreshToken = getRefreshToken(request);

  if (!refreshToken) {
    return sendError(response, 401, "Сначала войдите");
  }

  const tokens = newTokens();
  const { rows: [user] } = await db.query(
    "UPDATE sessions SET access_hash = $1, refresh_hash = $2, " +
    "access_expires_at = now() + $3::integer * interval '1 second', " +
    "refresh_expires_at = now() + $4::integer * interval '1 second' FROM users " +
    "WHERE refresh_hash = $5 AND refresh_expires_at > now() AND users.id = sessions.user_id " +
    "RETURNING users.id, users.display_name, users.contact",
    [tokenHash(tokens.accessToken), tokenHash(tokens.refreshToken), accessSeconds, refreshSeconds, tokenHash(refreshToken)]
  );

  if (!user) {
    return sendError(response, 401, "Сессия истекла, войдите снова");
  }

  sendSession(response, user, tokens);
});

app.get("/api/profile", requireSession, async (request, response) => {
  const { rows: [user] } = await db.query(
    "SELECT id, display_name, contact FROM users WHERE id = $1",
    [request.userId]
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
    [name, request.userId]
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
    [request.userId]
  );

  if (!user || !(await matchesPassword(currentPassword, user.password_hash))) {
    return sendError(response, 400, "Текущий пароль неверный");
  }

  const { rowCount } = await db.query(
    "UPDATE users SET password_hash = $1 WHERE id = $2 AND password_hash = $3",
    [await hashPassword(newPassword), request.userId, user.password_hash]
  );

  if (rowCount === 0) {
    return sendError(response, 409, "Пароль уже изменился");
  }

  response.sendStatus(204);
});

app.post("/api/logout", async (request, response) => {
  const accessToken = getAccessToken(request);
  const refreshToken = getRefreshToken(request);
  await db.query("DELETE FROM sessions WHERE access_hash = $1 OR refresh_hash = $2", [
    accessToken ? tokenHash(accessToken) : null,
    refreshToken ? tokenHash(refreshToken) : null
  ]);
  response.clearCookie("refresh_token", refreshCookie);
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
