# Бэкенд сервиса управления пользователями

```sh
docker compose up --build -d
```

Сервер слушает порт 3000

```text
POST /api/register  displayName, contact, password
POST /api/verify    registrationId, code
POST /api/login     contact, password
GET /api/profile
PATCH /api/profile  displayName
PATCH /api/password currentPassword, newPassword
POST /api/logout
```

Регистрация возвращает registrationId, для подтверждения передай его вместе с кодом 000000 - хардкод

Подтверждение и вход возвращают token, передай его в заголовке Authorization в формате Bearer TOKEN для профиля, смены пароля и выхода
