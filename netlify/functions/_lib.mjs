const ORIGINS = () => [process.env.URL, "https://localhost", "capacitor://localhost", "http://localhost:5173", "http://localhost:8888"].filter(Boolean);

export function endpoint(run) {
  return async (event) => {
    const origin = event.headers?.origin;
    const headers = { "Content-Type": "application/json", "Cache-Control": "no-store", Vary: "Origin" };
    if (origin && ORIGINS().includes(origin)) Object.assign(headers, {
      "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" });
    const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });
    if (event.httpMethod === "OPTIONS") return { statusCode: 204, headers, body: "" };
    if (event.httpMethod !== "POST") return reply(405, { error: "Método no permitido." });
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY, AI_MODEL } = process.env;
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !OPENAI_API_KEY || !AI_MODEL) return reply(503, { error: "La IA aún no está configurada en el servidor." });

    const token = (event.headers.authorization || "").replace(/^Bearer /i, "");
    if (!token) return reply(401, { error: "Inicia sesión." });
    const who = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${token}` } });
    if (!who.ok) return reply(401, { error: "Sesión caducada. Vuelve a entrar." });
    const user = await who.json();

    let input;
    try { input = JSON.parse(event.body || "{}"); } catch { return reply(400, { error: "Petición no válida." }); }

    const rpc = (name, args) => fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: "POST", body: JSON.stringify(args),
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" } });

    let quota;
    const spend = async (cap = "commercial.photo_analysis") => {
      const r = await rpc("sp_consume", { p_user: user.id, p_cap: cap });
      const data = await r.json().catch(() => ({}));
      if (r.ok) { quota = data; return; }
      const m = String(data.message || "");
      const e = new Error(m.includes("CUOTA") ? "Has agotado los análisis de este periodo." : m.includes("SUSCRIPCION") ? "La suscripción no está vigente." : "No tienes acceso.");
      e.status = m.includes("CUOTA") ? 429 : 403; throw e;
    };
    // Consultas con la sesión del propio usuario: la base de datos aplica sus permisos.
    const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
    const mine = async (path, args) => {
      if (!anon) return [];
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { method: args ? "POST" : "GET", body: args ? JSON.stringify(args) : undefined,
        headers: { apikey: anon, Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
      return r.ok ? r.json() : [];
    };
    try { return reply(200, await run(input, spend, { user, rpc, mine })); }
    catch (e) {
      if (quota && !e.keepCharge) await rpc("sp_refund", { p_org: quota.org, p_period: quota.period }).catch(() => {});
      return reply(e.status || 502, { error: e.status ? e.message : "El servicio de IA no ha respondido. Inténtalo de nuevo." });
    }
  };
}

export function fail(status, message) { const e = new Error(message); e.status = status; return e; }

export async function ask(input, maxTokens = 1200, search = false) {
  const call = (tools) => fetch("https://api.openai.com/v1/responses", {
    method: "POST", signal: AbortSignal.timeout(25000),
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: process.env.AI_MODEL, input, max_output_tokens: maxTokens, store: false, ...(tools ? { tools } : {}) }) });
  let r = await call(search ? [{ type: "web_search" }] : null);
  if (!r.ok && search) r = await call(null); // el modelo no admite búsqueda: responde sin ella
  if (!r.ok) throw new Error("provider");
  const data = await r.json();
  return (data.output || []).flatMap((i) => i.content || []).filter((i) => i.type === "output_text").map((i) => i.text).join("\n");
}
