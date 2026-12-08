/** HTTP avec timeouts, 3 essais et backoff ; journaux expurgés des secrets. */
const SECRET_ENV = /TOKEN|SECRET|KEY|PASSWORD/i;

export function redact(s: string): string {
  let out = s;
  for (const [k, v] of Object.entries(process.env)) {
    if (v && v.length >= 8 && SECRET_ENV.test(k)) out = out.split(v).join(`***${k}***`);
  }
  return out.replace(/(access_token=)[^&\s"]+/gi, "$1***").replace(/(OAuth |Bearer )[A-Za-z0-9._\-|]+/g, "$1***");
}

export const log = (scope: string, msg: string) => console.log(`[${scope}] ${redact(msg)}`);

export class HttpError extends Error {
  constructor(public status: number, public body: string, public retryable: boolean) {
    super(`HTTP ${status} : ${redact(body).slice(0, 500)}`);
  }
}

export async function request(url: string, init: RequestInit & { timeoutMs?: number } = {}, attempts = 3): Promise<any> {
  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(init.timeoutMs ?? 60_000) });
      const text = await res.text();
      if (!res.ok) throw new HttpError(res.status, text, res.status >= 500 || res.status === 429);
      try { return JSON.parse(text); } catch { return text; }
    } catch (e: any) {
      last = e;
      const retryable = e instanceof HttpError ? e.retryable : true; // réseau / timeout : on réessaie
      log("http", `essai ${i}/${attempts} échoué (${e instanceof HttpError ? e.status : e?.name}) ${redact(String(e?.message ?? e)).slice(0, 300)}`);
      if (!retryable || i === attempts) break;
      await new Promise((r) => setTimeout(r, 2000 * 2 ** (i - 1)));
    }
  }
  throw last;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
