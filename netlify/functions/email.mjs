// Envío de correo con adjunto (Resend). Solo para la oficina de una empresa con Business activo.
const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) });

export const handler = async (event) => {
  if (event.httpMethod !== "POST") return json(405, { error: "Método no permitido." });
  const { SUPABASE_URL, RESEND_API_KEY, BILLING_FROM, MAIL_FROM } = process.env;
  const anon = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  const from = MAIL_FROM || BILLING_FROM;
  if (!SUPABASE_URL || !anon || !RESEND_API_KEY || !from) return json(503, { error: "El envío desde Specula aún no está configurado. Usa «Abrir en mi correo»." });
  const token = (event.headers.authorization || "").replace(/^Bearer /i, "");
  const headers = { apikey: anon, Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const rpc = async (name) => { const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: "POST", headers, body: "{}" }); return r.ok ? r.json() : null; };
  const [me, profile] = token ? await Promise.all([rpc("sp_me"), rpc("sp_profile")]) : [null, null];
  if (!me?.member?.active || !me.sub?.valid || !me.caps?.includes("business.core") || !profile?.office) return json(403, { error: "No tienes permiso para enviar correos." });

  let x;
  try { x = JSON.parse(event.body || "{}"); } catch { return json(400, { error: "Petición no válida." }); }
  const to = String(x.to || "").trim(), subject = String(x.subject || "").slice(0, 200), body = String(x.body || "").slice(0, 20000);
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to) || !subject || !body) return json(400, { error: "Revisa destinatario, asunto y mensaje." });
  const attachments = x.attachment?.content ? [{ filename: String(x.attachment.name || "documento.pdf").slice(0, 120), content: String(x.attachment.content) }] : undefined;
  const sender = `${String(me.org.name).replace(/[<>"\r\n]/g, "")} <${from.replace(/^.*<|>$/g, "")}>`;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: sender, to: [to], subject, text: body, reply_to: profile.email, attachments }) });
  return r.ok ? json(200, { ok: true }) : json(502, { error: "El servicio de correo ha rechazado el envío." });
};
