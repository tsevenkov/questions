/** Cloudflare Worker: sends submitted brief as a Telegram document. */
function cors(origin, env) {
  const allowed = env.ALLOWED_ORIGIN || "";
  const ok = origin && (origin === allowed || allowed === "*");
  return {"Access-Control-Allow-Origin":ok ? origin : "null", "Access-Control-Allow-Methods":"POST, OPTIONS", "Access-Control-Allow-Headers":"Content-Type", "Vary":"Origin"};
}
function json(data, status, headers) {
  return new Response(JSON.stringify(data), {status, headers:{...headers,"Content-Type":"application/json; charset=utf-8"}});
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = cors(origin, env);
    if (request.method === "OPTIONS") return new Response(null, {status:204, headers});
    if (request.method !== "POST") return json({ok:false,error:"Method not allowed"},405,headers);
    if (env.ALLOWED_ORIGIN && origin !== env.ALLOWED_ORIGIN) return json({ok:false,error:"Origin not allowed"},403,headers);
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return json({ok:false,error:"Worker is not configured"},500,headers);
    try {
      const form = await request.formData();
      const file = form.get("file");
      const company = String(form.get("company") || "Новый проект").slice(0,120);
      if (!(file instanceof File)) return json({ok:false,error:"Файл брифа не получен"},400,headers);
      if (file.size > 20 * 1024 * 1024) return json({ok:false,error:"Файл превышает лимит 20 МБ"},413,headers);
      const upload = new FormData();
      upload.append("chat_id", env.TELEGRAM_CHAT_ID);
      upload.append("caption", `Получен новый бриф: ${company}`);
      upload.append("document", file, file.name || "brief.txt");
      const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendDocument`, {method:"POST",body:upload});
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.description || "Telegram не принял документ");
      return json({ok:true},200,headers);
    } catch (error) {
      return json({ok:false,error:error.message || "Internal error"},500,headers);
    }
  }
};
