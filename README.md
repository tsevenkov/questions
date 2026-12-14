# Бриф для сайта

Пошаговая анкета для клиента: обязательные поля, автосохранение черновика и отправка готового брифа документом в Telegram.

## Файлы

- `index.html` — анкета (один файл, без сборки и зависимостей).
- `worker.js` — Cloudflare Worker: принимает TXT-отчёт с сайта и отправляет его в Telegram.

Репозиторий: <https://github.com/tsevenkov/questions>

---

## 1. Публикация сайта на GitHub Pages

**Уже сделано:** сайт опубликован по адресу **<https://tsevenkov.github.io/questions/>**. Репозиторий публичный, GitHub Pages настроен на ветку `master`, папку `/ (root)`.

Если переносите проект в другой репозиторий или включаете Pages заново:

1. **Сделайте репозиторий публичным** — на бесплатном тарифе GitHub Pages работает только для публичных репозиториев:
   **Settings → General → внизу Danger zone → Change repository visibility → Change to public**.
2. Откройте **Settings → Pages**.
3. В блоке **Build and deployment** укажите:
   - **Source** — `Deploy from a branch`;
   - **Branch** — `master` (в этом репозитории основная ветка называется `master`, а не `main`);
   - **Folder** — `/ (root)`.
4. Нажмите **Save** и подождите 1–2 минуты.
5. Сайт откроется по адресу **<https://tsevenkov.github.io/questions/>**.

Обновление сайта: измените файл, затем

```powershell
git add .
git commit -m "Обновил бриф"
git push
```

GitHub Pages пересоберёт сайт автоматически за 1–2 минуты.

---

## 2. Бот в Telegram

1. Откройте в Telegram **@BotFather** → отправьте `/newbot` → задайте имя и username (например, `mybrief_bot`).
2. Скопируйте токен вида `8123456789:AAH...` — это `TELEGRAM_BOT_TOKEN`.
3. Откройте своего бота по ссылке `https://t.me/<username>`, нажмите **Start** и отправьте любое сообщение (без этого бот не сможет вам писать).
4. Узнайте `chat_id`: откройте в браузере
   `https://api.telegram.org/bot<ТОКЕН>/getUpdates`
   и найдите `"chat":{"id":123456789,...}`. Это число и есть `TELEGRAM_CHAT_ID`.

### Если брифы должны приходить в группу

1. Создайте группу, добавьте в неё бота и разрешите ему отправлять сообщения (в супергруппе проще сделать бота админом).
2. Отправьте в группу любое сообщение от своего имени.
3. Снова откройте `getUpdates` — id группы начинается с `-100...` (например, `-1001234567890`). Это и есть `TELEGRAM_CHAT_ID`.
4. Если в группе включены темы (Topics), добавьте переменную `TELEGRAM_THREAD_ID` — номер темы из ссылки на неё (`.../123`).

> Бот не может первым написать человеку: получатель должен сам нажать Start. Для группы — бот должен быть участником.

---

## 3. Cloudflare Worker — отправка в Telegram

Токен нельзя хранить в `index.html`: сайт статический, любой посетитель увидит токен. Worker держит токен на сервере.

1. Зарегистрируйтесь на <https://dash.cloudflare.com> (бесплатный тариф).
2. **Workers & Pages → Create → Worker** → имя, например `brief-bot` → **Deploy**.
3. **Edit code** → удалите весь код → вставьте содержимое `worker.js` из репозитория → **Deploy**.
4. Откройте **Settings → Variables and Secrets** и добавьте:

   | Имя | Тип | Значение |
   |---|---|---|
   | `TELEGRAM_BOT_TOKEN` | Secret | токен из @BotFather |
   | `TELEGRAM_CHAT_ID` | Text | chat_id получателя; несколько — через запятую |
   | `ALLOWED_ORIGIN` | Text | `https://tsevenkov.github.io` |
   | `TELEGRAM_THREAD_ID` | Text *(необязательно)* | id темы в супергруппе |

   `ALLOWED_ORIGIN` указывается без пути и без `/` в конце — только домен.

5. Скопируйте адрес Worker из блока **Deploy**: `https://brief-bot.<аккаунт>.workers.dev`.

---

## 4. Подключение сайта к Worker

В `index.html` найдите строку

```js
const SUBMIT_ENDPOINT = "";
```

и укажите адрес Worker:

```js
const SUBMIT_ENDPOINT = "https://brief-bot.<аккаунт>.workers.dev/";
```

Сохраните, закоммитьте и запушьте — после обновления Pages кнопка «Отправить бриф» начнёт присылать файл в Telegram.

---

## Проверка

1. Откройте <https://tsevenkov.github.io/questions/>, заполните анкету и нажмите «Отправить бриф».
2. В Telegram придёт документ `ГГГГ-ММ-ДД-brief-<компания>.txt` с подписью: компания, контакт, телефон, почта. Внутри файла — все ответы, сгруппированные по разделам.
3. Если появилась ошибка:
   - `Worker не настроен` — не добавлены `TELEGRAM_BOT_TOKEN` и `TELEGRAM_CHAT_ID`;
   - `Origin not allowed` — `ALLOWED_ORIGIN` не совпадает с адресом сайта;
   - `chat not found` / `Forbidden` — неверный `TELEGRAM_CHAT_ID`, не нажали Start у бота или бот не добавлен в группу;
   - `Telegram не принял документ` — смотрите логи: Cloudflare → Worker → **Logs** (Real-time logs).

Пока `SUBMIT_ENDPOINT` пустой, кнопка просто скачивает TXT-файл на устройство — так можно проверить анкету до настройки Telegram.
