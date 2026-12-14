/**
 * Cloudflare Worker: принимает бриф из формы на GitHub Pages
 * и отправляет его документом в Telegram.
 *
 * Переменные окружения (Settings → Variables and Secrets):
 *   TELEGRAM_BOT_TOKEN  — Secret, токен бота из @BotFather
 *   TELEGRAM_CHAT_ID    — Text, id чата или группы; несколько значений — через запятую
 *   ALLOWED_ORIGIN      — Text, https://tsevenkov.github.io
 *   TELEGRAM_THREAD_ID  — Text (необязательно), id темы в супергруппе
 */

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const TELEGRAM_API = "https://api.telegram.org";

function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGIN || "")
    .split(",")
    .map((value) => value.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

function corsHeaders(origin, env) {
  const list = allowedOrigins(env);
  const ok = origin && (list.length === 0 || list.includes("*") || list.includes(origin));
  return {
    "Access-Control-Allow-Origin": ok ? origin : "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
  });
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cleanFileName(value, fallback) {
  const name = String(value || "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return name || fallback;
}

function buildCaption(company, contact, phone, email) {
  const lines = ["<b>Новый бриф с сайта</b>", `Компания: <b>${escapeHtml(company)}</b>`];
  if (contact) lines.push(`Контакт: ${escapeHtml(contact)}`);
  if (phone) lines.push(`Телефон: ${escapeHtml(phone)}`);
  if (email) lines.push(`Почта: ${escapeHtml(email)}`);
  lines.push("Все ответы — в приложенном файле.");
  return lines.join("\n");
}

async function sendDocument(env, chatId, file, caption) {
  const upload = new FormData();
  upload.append("chat_id", chatId);
  if (env.TELEGRAM_THREAD_ID) upload.append("message_thread_id", String(env.TELEGRAM_THREAD_ID));
  upload.append("caption", caption);
  upload.append("parse_mode", "HTML");
  upload.append("document", file, file.name || "brief.txt");

  const response = await fetch(`${TELEGRAM_API}/bot${env.TELEGRAM_BOT_TOKEN}/sendDocument`, {
    method: "POST",
    body: upload,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) {
    throw new Error(result.description || `Telegram вернул статус ${response.status}`);
  }
  return result;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = corsHeaders(origin, env);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method === "GET") return json({ ok: true, service: "brief-telegram" }, 200, headers);
    if (request.method !== "POST") return json({ ok: false, error: "Method not allowed" }, 405, headers);

    const list = allowedOrigins(env);
    if (list.length && !list.includes("*") && !list.includes(origin)) {
      return json({ ok: false, error: "Origin not allowed" }, 403, headers);
    }
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
      return json(
        { ok: false, error: "Worker не настроен: добавьте TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID" },
        500,
        headers
      );
    }

    let form;
    try {
      form = await request.formData();
    } catch (error) {
      return json({ ok: false, error: "Не удалось прочитать форму" }, 400, headers);
    }

    const file = form.get("file");
    const company = String(form.get("company") || "Новый проект").slice(0, 120);
    const contact = String(form.get("contact") || "").slice(0, 120);
    const phone = String(form.get("phone") || "").slice(0, 60);
    const email = String(form.get("email") || "").slice(0, 120);

    if (!(file instanceof File) || file.size === 0) {
      return json({ ok: false, error: "Файл брифа не получен" }, 400, headers);
    }
    if (file.size > MAX_FILE_SIZE) {
      return json({ ok: false, error: "Файл превышает лимит 20 МБ" }, 413, headers);
    }

    const base = cleanFileName(file.name || "brief.txt", "brief.txt").replace(/\.txt$/i, "");
    const stamp = new Date().toISOString().slice(0, 10);
    const document = new File([await file.arrayBuffer()], `${stamp}-${base}.txt`, {
      type: "text/plain",
    });
    const caption = buildCaption(company, contact, phone, email);
    const chatIds = String(env.TELEGRAM_CHAT_ID)
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    const errors = [];
    let delivered = 0;
    for (const chatId of chatIds) {
      try {
        await sendDocument(env, chatId, document, caption);
        delivered += 1;
      } catch (error) {
        errors.push(`${chatId}: ${error.message || "неизвестная ошибка"}`);
      }
    }

    if (delivered === 0) {
      return json(
        { ok: false, error: `Telegram не принял документ. ${errors.join("; ")}` },
        502,
        headers
      );
    }
    return json({ ok: true, delivered }, 200, headers);
  },
};
