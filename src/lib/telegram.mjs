// Запросы к Telegram Bot API. Адрес запроса содержит токен, поэтому в ошибки и журнал он не попадает никогда.
import { sleep } from "./pool.mjs";

export class TelegramError extends Error {
  constructor(method, code, description) { super(`Telegram ${method}: ${description || code}`); this.code = code; }
}

/** bot("sendMessage", {...}) → result. Если Telegram просит подождать, ждём и повторяем один раз. */
export function telegram(token, { fetchImpl = globalThis.fetch, pause = sleep } = {}) {
  return async function call(method, payload = {}, { file, timeoutMs = 30000 } = {}) {
    for (let attempt = 0; ; attempt++) {
      let body = JSON.stringify(payload);
      const headers = { "content-type": "application/json" };
      if (file) {
        delete headers["content-type"];
        body = new FormData();
        for (const [k, v] of Object.entries(payload)) body.append(k, typeof v === "object" ? JSON.stringify(v) : String(v));
        body.append(file.field, new Blob([file.data], { type: file.type }), file.name);
      }
      let res;
      try { res = await fetchImpl(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers, body, signal: AbortSignal.timeout(timeoutMs) }); } catch (error) { throw new TelegramError(method, 0, error.name === "TimeoutError" ? "нет ответа" : "нет связи"); }
      const answer = await res.json().catch(() => ({}));
      if (answer.ok) return answer.result;
      const wait = answer.parameters?.retry_after;
      if (res.status === 429 && wait <= 30 && !attempt) { await pause((wait + 1) * 1000); continue; }
      throw new TelegramError(method, answer.error_code || res.status, answer.description);
    }
  };
}
