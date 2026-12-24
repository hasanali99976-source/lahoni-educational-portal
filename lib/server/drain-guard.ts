import "server-only";

// Read protection, not a quota meter. No extra Firestore operations, PII or writes.
const inFlight = new Map<string, Promise<unknown>>();
const BACKOFF_MS = 60_000;
let quotaBackoffUntil = 0;
let windowStartedAt = Date.now(), windowDocuments = 0, windowReported = false;
function recordHeavyRead(operation:string, documents:number, durationMs:number) {
  const now=Date.now();if(now-windowStartedAt>=60_000){windowStartedAt=now;windowDocuments=0;windowReported=false;}
  windowDocuments+=documents;
  if(documents>=250||durationMs>=3000) console.warn("PORTAL_DRAIN_HEAVY_READ",JSON.stringify({operation,documents,durationMs}));
  if(windowDocuments>=750&&!windowReported){windowReported=true;console.warn("PORTAL_DRAIN_HEAVY_READ",JSON.stringify({operation:"worker-minute-total",documents:windowDocuments,windowSeconds:60}));}
}

function quotaError(error: unknown) {
  const e = error as { code?: unknown; message?: unknown; details?: unknown };
  return Number(e?.code) === 8 || /resource[-_ ]exhausted|quota exceeded/i.test(`${e?.code ?? ""} ${e?.message ?? ""} ${e?.details ?? ""}`);
}

export async function guardQuery<T extends { size: number }>(operation: string, key: string, read: () => Promise<T>): Promise<T> {
  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;
  if (Date.now() < quotaBackoffUntil) throw Object.assign(new Error("PORTAL_DRAIN_QUOTA_BACKOFF"), { code: "resource-exhausted" });
  const start = Date.now();
  const work = (async () => {
    try {
      const result = await read();
      recordHeavyRead(operation,result.size,Date.now()-start);
      return result;
    } catch (error) {
      if (quotaError(error)) {
        quotaBackoffUntil = Date.now() + BACKOFF_MS;
        console.warn("PORTAL_DRAIN_QUOTA_BACKOFF", JSON.stringify({ operation, retryAfterSeconds: BACKOFF_MS / 1000 }));
      }
      throw error;
    }
  })();
  inFlight.set(key, work);
  try { return await work; } finally { if (inFlight.get(key) === work) inFlight.delete(key); }
}
