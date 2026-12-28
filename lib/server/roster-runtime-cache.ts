import "server-only";
import { getCache } from "@vercel/functions";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import type { CachedDocument } from "./shared-read-cache";

// Hobby teams may share a regional Runtime Cache across projects. Use a
// project-specific key namespace and authenticated encryption. No names,
// codes, phone numbers, or credentials are stored in plaintext.
const PREFIX = "tahdheeb-history:prj_ELg13yTjErjCrNKptPHF3bWJc61v:central-roster:v1";
const GENERATION = PREFIX + ":generation";
const TAG = PREFIX + ":data";
const TTL = 1800;
const flights = new Map<string, Promise<CachedDocument[]>>();

function encryptionKey() {
  // The existing private service-account credential is only used inside the
  // server to derive a separate, domain-specific cache encryption key.
  // Do not use the source-code fallback session secret.
  const material = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_ADMIN_PRIVATE_KEY;
  if (process.env.VERCEL_ENV !== "production" || !material || material.length < 128) return null;
  return createHmac("sha256", material).update(PREFIX + ":encryption").digest();
}

function seal(rows: CachedDocument[], key: Buffer, identity: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(identity));
  const bytes = Buffer.concat([cipher.update(gzipSync(Buffer.from(JSON.stringify(rows)))), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString("base64url");
}

function open(value: unknown, key: Buffer, identity: string): CachedDocument[] | null {
  if (typeof value !== "string" || value.length > 2_000_000) return null;
  try {
    const bytes = Buffer.from(value, "base64url");
    if (bytes.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(identity));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const plain = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
    const rows: unknown = JSON.parse(gunzipSync(plain, { maxOutputLength: 16 * 1024 * 1024 }).toString("utf8"));
    if (!Array.isArray(rows) || !rows.every(row => row && typeof row.id === "string" && row.data && typeof row.data === "object")) return null;
    return rows as CachedDocument[];
  } catch { return null; }
}

async function generation(cache: ReturnType<typeof getCache>) {
  const current = await cache.get(GENERATION);
  if (typeof current === "string" && /^[0-9a-f-]{36}$/.test(current)) return current;
  const next = randomUUID();
  await cache.set(GENERATION, next, { ttl: 86400 });
  return next;
}

export async function readRuntimeRoster(kind: "students" | "classes", load: (generationKey: string) => Promise<CachedDocument[]>, fallback: () => Promise<CachedDocument[]>) {
  const key = encryptionKey();
  if (!key) return fallback();
  let cache: ReturnType<typeof getCache>, identity: string;
  try {
    cache = getCache();
    identity = PREFIX + ":" + await generation(cache) + ":" + kind;
    const hit = open(await cache.get(identity), key, identity);
    if (hit !== null) { console.info("PORTAL_ROSTER_RUNTIME_CACHE_HIT", kind); return hit; }
  } catch {
    console.warn("PORTAL_DRAIN_ROSTER_RUNTIME_CACHE_UNAVAILABLE");
    return fallback();
  }
  const pending = flights.get(identity);
  if (pending) return pending;
  const work = (async () => {
    const rows = await load(identity);
    try {
      const payload = seal(rows, key, identity);
      if (payload.length <= 1_900_000) {
        // Old in-flight reads stay under the old generation after an edit.
        await cache.set(identity, payload, { ttl: TTL, tags: [TAG] });
      } else console.warn("PORTAL_DRAIN_ROSTER_RUNTIME_CACHE_TOO_LARGE");
    } catch { console.warn("PORTAL_DRAIN_ROSTER_RUNTIME_CACHE_WRITE_FAILED"); }
    return rows;
  })();
  flights.set(identity, work);
  try { return await work; } finally { if (flights.get(identity) === work) flights.delete(identity); }
}

export async function expireRuntimeRoster() {
  if (!encryptionKey()) return;
  try {
    const cache = getCache();
    // A different generation prevents a concurrent old read from becoming
    // the active snapshot after administration saves an edit.
    await cache.set(GENERATION, randomUUID(), { ttl: 86400 });
  } catch {
    try { await getCache().expireTag(TAG); }
    catch { console.warn("PORTAL_DRAIN_ROSTER_RUNTIME_CACHE_INVALIDATION_FAILED"); }
  }
}
