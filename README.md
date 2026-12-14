# Бриф для сайта

## Файлы

- `index.html` — пошаговая анкета с проверкой обязательных полей, автосохранением черновика и скачиванием TXT-отчёта.
- `worker.js` — Cloudflare Worker для отправки отчёта документом в Telegram.

## Публикация сайта

Загрузите `index.html` и `worker.js` в корень репозитория `tsevenkov/questions`. В GitHub откройте **Settings → Pages** и выберите публикацию из ветки `main`, папка `/ (root)`. После публикации сайт будет доступен по адресу `https://tsevenkov.github.io/questions/`.

## Настройка уведомлений в Telegram

1. Создайте бота через `@BotFather` и скопируйте токен.
2. Напишите боту `/start` (или добавьте бота в нужную группу и отправьте сообщение).
3. Узнайте `chat_id` через `https://api.telegram.org/bot<ТОКЕН>/getUpdates` после сообщения боту.
4. Создайте Cloudflare Worker из файла `worker.js`.
5. В **Settings → Variables and Secrets** добавьте `TELEGRAM_BOT_TOKEN` как Secret, `TELEGRAM_CHAT_ID` как Variable и `ALLOWED_ORIGIN` как `https://tsevenkov.github.io`.
6. Скопируйте URL Worker и укажите его в `index.html` в строке `const SUBMIT_ENDPOINT = "";`.

Токен храните только в Cloudflare Secrets — не добавляйте его в файлы проекта или GitHub. Worker принимает TXT-файл из формы и отправляет его Telegram-чатy как документ.

## Проверка

Пока Worker не настроен, кнопка отправки скачивает отчёт на устройство. После добавления URL Worker выполните тестовую отправку и проверьте чат Telegram.
