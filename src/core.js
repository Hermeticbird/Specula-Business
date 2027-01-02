// Conexión y utilidades comunes de Specula Business.
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configured = Boolean(url && key);
export const supabase = configured ? createClient(url, key, { auth: { storageKey: "specula-business-auth" } }) : null;

export function explain(m = "") {
  if (/row-level security|permission denied/i.test(m)) return "No tienes permiso o la suscripción no está vigente.";
  if (/does not exist|could not find|schema cache/i.test(m)) return "La base de datos no está actualizada: ejecuta ACTUALIZAR.sql en Supabase.";
  if (/failed to fetch|network/i.test(m)) return "No hay conexión con el servidor.";
  if (/invalid login/i.test(m)) return "Correo o contraseña incorrectos.";
  if (/violates foreign key/i.test(m)) return "No se puede: hay datos relacionados.";
  if (/duplicate key/i.test(m)) return "Ya existe un registro igual.";
  return m;
}
const check = ({ data, error }) => { if (error) throw new Error(explain(error.message)); return data; };
export const rpc = async (name, args) => check(await supabase.rpc(name, args));
// Lee una tabla completa por páginas (Supabase entrega como mucho 1000 filas por petición).
export async function list(table, match = {}, order = "created_at", asc = false) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase.from(table).select("*").order(order, { ascending: asc }).range(from, from + 999);
    for (const [k, v] of Object.entries(match)) q = q.eq(k, v);
    const rows = check(await q);
    out.push(...rows);
    if (rows.length < 1000 || out.length >= 20000) return out;
  }
}
export const insert = async (table, row) => check(await supabase.from(table).insert(row));
export const update = async (table, id, patch, col = "id") => check(await supabase.from(table).update(patch).eq(col, id));
export const remove = async (table, id) => check(await supabase.from(table).delete().eq("id", id));
export const upsert = async (table, row, onConflict) => check(await supabase.from(table).upsert(row, onConflict ? { onConflict } : undefined));

export const uid = () => crypto.randomUUID();
export const euros = (c) => ((c || 0) / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
export const toCents = (v) => (v === "" || v == null ? null : Math.round(Number(String(v).replace(",", ".")) * 100));
export const fromCents = (c) => (c == null ? "" : String(c / 100));
export const num = (v, d = 0) => { if (v == null || v === "") return d; const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : d; };
export const fecha = (d) => (d ? new Date(d).toLocaleDateString("es-ES") : "");
export const hora = (d) => (d ? new Date(d).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : "");
export const hoy = () => new Date().toLocaleDateString("sv-SE");
export const addDays = (d, n) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE"); };
export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export async function upload(path, blob) {
  check(await supabase.storage.from("sp-files").upload(path, blob, { contentType: blob.type }));
  return path;
}
export async function signedBlob(path) {
  const data = check(await supabase.storage.from("sp-files").createSignedUrl(path, 60));
  const r = await fetch(data.signedUrl);
  if (!r.ok) throw new Error("No se pudo descargar el archivo.");
  return r.blob();
}
export const FILE_TYPES = "application/pdf,image/jpeg,image/png";
export function checkFile(f) {
  if (!f || !FILE_TYPES.split(",").includes(f.type)) throw new Error("Solo se admiten PDF, JPG o PNG.");
  if (f.size > 10 * 1024 * 1024) throw new Error("El archivo supera los 10 MB.");
  return f;
}
export const ext = (f) => ({ "application/pdf": "pdf", "image/png": "png" }[f.type] || "jpg");
export function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name.replace(/[^\p{L}\p{N} ._-]/gu, "-");
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function csv(name, head, rows) {
  // Se antepone ' a las celdas que Excel podría ejecutar como fórmula.
  const cell = (v) => { let s = String(v ?? ""); if (/^[=+@\t\r]|^-(?![\d.,]+$)/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  download(new Blob(["\ufeff" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n")], { type: "text/csv" }), name + ".csv");
}
export async function api(path, body) {
  const { data } = await supabase.auth.getSession();
  let r;
  try {
    r = await fetch(`/api/${path}`, { method: "POST", body: JSON.stringify(body),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token || ""}` } });
  } catch { throw new Error("Sin conexión con el servidor."); }
  const out = await r.json().catch(() => null);
  if (!r.ok || !out) throw new Error(out?.error || "Esta función se activa al publicar en Netlify y configurar sus claves.");
  return out;
}
export const ai = async (mode, text, extra) => (await api("ai", { mode, text, ...extra })).text;
