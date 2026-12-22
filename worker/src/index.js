// Sync API for the daily life tracker.
// Each person picks a private sync code; data is stored under its SHA-256 hash.
// GET  /state  -> saved JSON (or {} if none)
// PUT  /state  -> save JSON body
// Header: X-Sync-Code: <code>  (at least 8 characters)

const MAX = 400_000; // bytes

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Sync-Code",
  "Access-Control-Max-Age": "86400",
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function idFor(code) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("dlt:" + code));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    const url = new URL(req.url);
    if (url.pathname !== "/state") return json({ error: "not found" }, 404);

    const code = req.headers.get("X-Sync-Code") || "";
    if (code.length < 8 || code.length > 200) return json({ error: "sync code must be 8+ characters" }, 401);
    const id = await idFor(code);

    if (req.method === "GET") {
      const row = await env.DB.prepare("SELECT body, updated FROM state WHERE id = ?").bind(id).first();
      return json(row ? { ...JSON.parse(row.body), updated: row.updated } : {});
    }

    if (req.method === "PUT") {
      const text = await req.text();
      if (text.length > MAX) return json({ error: "too large" }, 413);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: "bad json" }, 400); }
      if (typeof body !== "object" || !body || Array.isArray(body)) return json({ error: "bad body" }, 400);
      const now = Date.now();
      await env.DB.prepare(
        "INSERT INTO state (id, body, updated) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET body = ?2, updated = ?3"
      ).bind(id, JSON.stringify(body), now).run();
      return json({ ok: true, updated: now });
    }

    return json({ error: "method not allowed" }, 405);
  },
};
