// Personal: fichas con carpetas, documentos para firmar y fichajes de todos.
import React, { useState } from "react";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Plus, Download, ArrowLeft, Upload, Pencil, UserPlus } from "lucide-react";
import { supabase, list, insert, rpc, uid, upload, signedBlob, download, fecha, hora, hoy, addDays, csv, checkFile, explain } from "./core.js";
import { savePdf } from "./pdf.js";
import { Header, Btn, Panel, Table, Tabs, Badge, FormModal, Modal, KV, useApp, useLoad, useRun } from "./ui.jsx";
import { Files } from "./Files.jsx";
import { Composer } from "./Mail.jsx";
import { JobTable } from "./Work.jsx";

// ---------- Fichajes ----------
const KINDS = [["entrada", "Entrada"], ["pausa", "Pausa"], ["vuelta", "Vuelta"], ["salida", "Salida"]];
export function workedHours(punches) {
  let total = 0, start = null;
  for (const p of punches.filter((x) => !x.voided).sort((a, b) => a.at.localeCompare(b.at))) {
    if (p.kind === "entrada" || p.kind === "vuelta") start = start ?? new Date(p.at);
    else if (start) { total += new Date(p.at) - start; start = null; }
  }
  return total / 36e5;
}
export const hm = (h) => `${Math.floor(h)} h ${String(Math.round((h % 1) * 60) % 60).padStart(2, "0")} min`;
const day = (at) => new Date(at).toLocaleDateString("sv-SE");

function Punches({ userId }) {
  const app = useApp();
  const [from, setFrom] = useState(addDays(hoy(), -30)), [to, setTo] = useState(hoy()), [who, setWho] = useState(userId || ""), [edit, setEdit] = useState(null), [voided, setVoided] = useState(true);
  const [rows, again] = useLoad(() => rpc("sp_punch_list", { p_from: from, p_to: to }), [from, to]);
  const all = (rows || []).filter((r) => !who || r.user_id === who);
  const shown = all.filter((r) => voided || !r.voided).sort((a, b) => b.at.localeCompare(a.at));
  const days = new Map();
  for (const r of all) { const k = r.user_id + "|" + day(r.at); days.set(k, [...(days.get(k) || []), r]); }
  const summary = [...days].map(([k, list]) => ({ id: k, name: list[0].worker_name, date: k.split("|")[1], hours: workedHours(list), list: list.filter((x) => !x.voided).sort((a, b) => a.at.localeCompare(b.at)) })).sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  const total = summary.reduce((a, s) => a + s.hours, 0);
  const marks = (s) => s.list.map((p) => `${p.kind} ${hora(p.at)}`).join(" · ");
  const doc = () => ({ kind: "fichaje", title: "Registro de jornada", meta: [["Periodo", `${fecha(from)} a ${fecha(to)}`], ["Persona", who ? app.team.find((m) => m.user_id === who)?.full_name : "Toda la plantilla"], ["Total", hm(total)]],
    blocks: [{ table: { cols: [{ t: "Fecha", w: 70 }, { t: "Persona", w: 110 }, { t: "Marcas", w: 250 }, { t: "Horas", w: 70, right: true }], rows: [...summary].reverse().map((s) => [fecha(s.date), s.name, marks(s), hm(s.hours)]) } },
      rows?.some((r) => r.reason) && { h: "Correcciones (el fichaje original se conserva)" },
      rows?.some((r) => r.reason) && { table: { cols: [{ t: "Persona", w: 110 }, { t: "Fichaje", w: 140 }, { t: "Situación", w: 70 }, { t: "Motivo", w: 180 }], rows: all.filter((r) => r.reason).map((r) => [r.worker_name, `${r.kind} ${fecha(r.at)} ${hora(r.at)}`, r.voided ? "Anulado" : "Corregido", r.reason]) } }],
    sign: [["Por la empresa", ""], ["Persona trabajadora", who ? app.team.find((m) => m.user_id === who)?.full_name : ""]] });
  const local = (at) => { const d = new Date(at); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  return <>
    <Panel title="Filtro" actions={<><Btn small icon={Download} onClick={() => savePdf(app, doc()).catch((e) => app.toast(e.message))}>PDF</Btn>
      <Btn small onClick={() => csv("fichajes", ["Persona", "Tipo", "Fecha", "Hora", "Anulado", "Motivo", "Latitud", "Longitud"], shown.map((r) => [r.worker_name, r.kind, day(r.at), hora(r.at), r.voided ? "sí" : "no", r.reason, r.lat, r.lng]))}>CSV</Btn>
      <Btn small gold icon={Plus} onClick={() => setEdit({ user_id: who, kind: "entrada", at: local(new Date()) })}>Añadir fichaje</Btn></>}>
      <div className="filters">
        <label>Desde<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label>Hasta<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {!userId && <label>Persona<select value={who} onChange={(e) => setWho(e.target.value)}><option value="">Todas</option>{app.team.map((m) => <option key={m.user_id} value={m.user_id}>{m.full_name}</option>)}</select></label>}
        <label className="inline"><input type="checkbox" checked={voided} onChange={(e) => setVoided(e.target.checked)} />Ver anulados</label>
      </div>
      <p><b>Total del periodo: {hm(total)}</b></p>
    </Panel>
    <Panel title="Horas por día"><Table rows={rows && summary} empty="Sin fichajes." cols={[{ t: "Fecha", r: (s) => fecha(s.date), v: (s) => s.date }, { t: "Persona", r: (s) => s.name }, { t: "Marcas", r: marks }, { t: "Horas", right: true, r: (s) => hm(s.hours), v: (s) => s.hours }]} /></Panel>
    <Panel title="Todos los fichajes"><Table rows={rows && shown} empty="Sin fichajes." onRow={(r) => !r.voided && setEdit({ id: r.id, user_id: r.user_id, kind: r.kind, at: local(r.at) })} cols={[
      { t: "Persona", r: (r) => r.worker_name }, { t: "Tipo", r: (r) => r.kind }, { t: "Fecha y hora", r: (r) => `${fecha(r.at)} ${hora(r.at)}`, v: (r) => r.at },
      { t: "Lugar", stop: true, r: (r) => (r.lat ? <a target="_blank" rel="noreferrer noopener" href={`https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`}>Mapa</a> : "—") },
      { t: "Situación", r: (r) => <Badge s={r.voided ? "anulado" : r.origin === "empresa" ? "corregido" : "original"} /> }, { t: "Motivo", r: (r) => r.reason }]} /></Panel>
    {edit && <FormModal title={edit.id ? "Corregir fichaje" : "Añadir fichaje"} onClose={() => setEdit(null)} initial={edit} save="Guardar corrección"
      fields={[!edit.id && { k: "user_id", label: "Persona", type: "select", required: true, options: app.team.map((m) => [m.user_id, m.full_name]) },
        { k: "kind", label: "Tipo", type: "select", required: true, options: KINDS }, { k: "at", label: "Fecha y hora", type: "datetime-local", required: true },
        edit.id && { k: "void", label: "Solo anularlo (no sustituir)", type: "check" }, { k: "reason", label: "Motivo (obligatorio)", type: "textarea", required: true }]}
      onSave={async (v) => {
        const { error } = await supabase.rpc("sp_punch_fix", { p_id: edit.id || null, p_user: v.user_id || null, p_kind: v.kind, p_at: new Date(v.at).toISOString(), p_reason: v.reason || "", p_void: Boolean(v.void) });
        if (error) throw new Error(explain(error.message));
        again();
      }}><p className="hint">El fichaje original no se borra: queda anulado con tu nombre, la fecha y el motivo.</p></FormModal>}
  </>;
}
export function Timeclock() {
  return <><Header eyebrow="OPERACIONES" title="Fichajes" sub="Registro de jornada de toda la plantilla" /><Punches /></>;
}

// ---------- Documentos para firmar ----------
const SIGN_PLACES = [["auto", "Automático (junto a la palabra «Firma» o al final)"], ["derecha", "Abajo a la derecha"], ["izquierda", "Abajo a la izquierda"], ["centro", "Abajo al centro"]];
function SendToSign({ preset, onClose, onSaved }) {
  const app = useApp();
  const people = app.team.filter((m) => m.active);
  return <FormModal title="Enviar documento para firmar" onClose={onClose} save="Enviar" initial={{ place: "auto", ...(preset ? { ["m" + preset]: true } : {}) }}
    fields={[{ k: "file", label: "Documento PDF", type: "file", accept: "application/pdf", required: true, wide: true }, { k: "title", label: "Título", required: true, wide: true }, { k: "place", label: "Dónde va la firma", type: "select", options: SIGN_PLACES },
      ...people.map((m) => ({ k: "m" + m.user_id, label: `${m.full_name}${m.office ? " (oficina)" : ""}`, type: "check" }))]}
    onSave={async (v) => {
      const to = people.filter((m) => v["m" + m.user_id]);
      if (!to.length) throw new Error("Marca al menos una persona.");
      const f = checkFile(v.file);
      if (f.type !== "application/pdf") throw new Error("Para firmar tiene que ser un PDF.");
      for (const m of to) {
        const path = await upload(`${app.org.id}/firmas/${uid()}.pdf`, f);
        await insert("sp_sign_docs", { user_id: m.user_id, title: v.title, path, place: v.place || "auto" });
      }
      onSaved?.();
    }} />;
}
function SignList({ rows, showWho }) {
  const app = useApp(), [, run] = useRun();
  const open = (d) => run(async () => download(await signedBlob(d.signed_path || d.path), d.title + ".pdf"));
  return <Table rows={rows} empty="No hay documentos." cols={[showWho && { t: "Persona", r: (d) => app.team.find((m) => m.user_id === d.user_id)?.full_name }, { t: "Documento", r: (d) => d.title },
    { t: "Enviado", r: (d) => fecha(d.created_at), v: (d) => d.created_at }, { t: "Estado", r: (d) => <Badge s={d.status} /> }, { t: "Firmado", r: (d) => fecha(d.signed_at) },
    { t: "", r: (d) => <Btn small icon={Download} onClick={() => open(d)}>{d.status === "firmado" ? "Firmado" : "Ver"}</Btn> }].filter(Boolean)} />;
}

export function Team({ id, tab }) {
  const app = useApp();
  const owner = app.me.member.role === "owner";
  const [docs, again] = useLoad(() => list("sp_sign_docs"));
  const [send, setSend] = useState(false), [invite, setInvite] = useState(false), [mail, setMail] = useState(false), [busy, run] = useRun();
  const m = app.team.find((x) => x.user_id === id);
  const [jobs] = useLoad(() => (id ? list("sp_work_orders", { assigned_to: id }, "scheduled_on") : Promise.resolve([])), [id]);
  if (!id) return <>
    <Header eyebrow="OPERACIONES" title="Personal y técnicos" sub="Cada persona con sus carpetas">
      <Btn icon={Upload} onClick={() => setSend(true)}>Enviar a firmar</Btn>{owner && <Btn gold icon={UserPlus} onClick={() => setInvite(true)}>Invitar persona</Btn>}</Header>
    <Panel><Table rows={app.team} onRow={(x) => app.go("employees", x.user_id)} cols={[{ t: "Nombre", r: (x) => x.full_name }, { t: "Puesto", r: (x) => (x.role === "owner" ? "Responsable" : x.office ? "Oficina" : "Técnico") },
      { t: "Correo", r: (x) => x.email }, { t: "Teléfono", r: (x) => x.phone }, { t: "Por firmar", r: (x) => (docs || []).filter((d) => d.user_id === x.user_id && d.status === "pendiente").length || "" },
      { t: "Estado", r: (x) => <Badge s={x.active ? "activo" : "baja"} /> }]} /></Panel>
    <Panel title="Documentos enviados"><SignList rows={docs} showWho /></Panel>
    {send && <SendToSign onClose={() => setSend(false)} onSaved={again} />}
    {invite && <FormModal title="Invitar a la empresa" save="Invitar" onClose={() => setInvite(false)} fields={[{ k: "name", label: "Nombre completo", required: true }, { k: "email", label: "Correo", type: "email", required: true }]}
      onSave={async (v) => { await rpc("sp_invite", { p_email: v.email, p_full_name: v.name }); }}><p className="hint">La persona crea su cuenta en Specula Comercial con ese mismo correo y acepta la invitación.</p></FormModal>}
  </>;
  if (!m) return <p className="empty">Persona no encontrada.</p>;
  const t = tab || "ficha";
  return <>
    <Header eyebrow="PERSONAL" title={m.full_name} sub={m.email}><Btn icon={ArrowLeft} onClick={() => app.go("employees")}>Volver</Btn><Btn onClick={() => setMail(true)}>Correo</Btn></Header>
    <Tabs value={t} onChange={(k) => app.go("employees", m.user_id, k)} tabs={[["ficha", "Ficha"], ["firmas", "Envío de documentación"], ["carpetas", "Carpetas"], ["fichajes", "Fichajes"], ["trabajos", "Trabajos", jobs?.length]]} />
    {t === "ficha" && <Panel title="Datos"><KV items={[["Teléfono", m.phone], ["Dirección", m.address], ["Estado", m.status_text], ["Sobre", m.about], ["Acceso", m.active ? "Activo" : "Desactivado"], ["Business", m.office || m.role === "owner" ? "Sí (oficina)" : "No"]]} />
      {owner && m.role !== "owner" && <div className="actions">
        <Btn disabled={busy} onClick={() => run(async () => { await rpc("sp_set_office", { p_user: m.user_id, p_office: !m.office }); await app.reload("team"); }, "Guardado.")}>{m.office ? "Quitar acceso de oficina" : "Dar acceso de oficina (Business)"}</Btn>
        <Btn danger={m.active} disabled={busy} onClick={() => confirm(m.active ? "¿Desactivar su acceso?" : "¿Reactivar su acceso?") && run(async () => { await rpc("sp_set_member_active", { p_user: m.user_id, p_active: !m.active }); await app.reload("team"); }, "Guardado.")}>{m.active ? "Desactivar" : "Reactivar"}</Btn>
      </div>}</Panel>}
    {t === "firmas" && <Panel title="Documentos para firmar" actions={<Btn small gold icon={Upload} onClick={() => setSend(true)}>Enviar documento</Btn>}><SignList rows={docs?.filter((d) => d.user_id === m.user_id)} /></Panel>}
    {t === "carpetas" && <Files entity="trabajador" entityId={m.user_id} title="Carpetas (solo oficina)" folders={["Contrato", "Nóminas", "Formación y certificados", "Prevención", "Entrega de EPI", "Otros"]} />}
    {t === "fichajes" && <Punches userId={m.user_id} />}
    {t === "trabajos" && <Panel title="Trabajos asignados"><JobTable jobs={jobs} /></Panel>}
    {send && <SendToSign preset={m.user_id} onClose={() => setSend(false)} onSaved={again} />}
    {mail && <Composer onClose={() => setMail(false)} target={{ to: m.email, ref_kind: "personal", ref_id: m.user_id }} />}
  </>;
}

// ---------- Mis firmas (personal de oficina) ----------
function SignPad({ title, onDone, onClose }) {
  const [drawn, setDrawn] = useState(false);
  const ref = React.useRef(), down = React.useRef(false);
  const point = (e) => { const r = ref.current.getBoundingClientRect(); return [(e.clientX - r.left) * (ref.current.width / r.width), (e.clientY - r.top) * (ref.current.height / r.height)]; };
  const ctx = () => Object.assign(ref.current.getContext("2d"), { lineWidth: 3, lineCap: "round", strokeStyle: "#111315" });
  return <Modal title={"Firmar: " + title} onClose={onClose}>
    <canvas ref={ref} className="pad" width={600} height={240} aria-label="Zona de firma"
      onPointerDown={(e) => { down.current = true; ref.current.setPointerCapture(e.pointerId); const c = ctx(); c.beginPath(); c.moveTo(...point(e)); }}
      onPointerMove={(e) => { if (!down.current) return; const c = ctx(); c.lineTo(...point(e)); c.stroke(); setDrawn(true); }}
      onPointerUp={() => { down.current = false; }} />
    <div className="modal-actions"><Btn onClick={() => { ref.current.getContext("2d").clearRect(0, 0, 600, 240); setDrawn(false); }}>Borrar</Btn><span className="grow" /><Btn gold disabled={!drawn} onClick={() => onDone(ref.current.toDataURL("image/png"))}>Firmar</Btn></div>
  </Modal>;
}
async function stamp(file, signature, name, place) {
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const page = doc.getPages()[doc.getPageCount() - 1], { width } = page.getSize();
  const img = await doc.embedPng(signature), size = img.scaleToFit(170, 70);
  const x = { izquierda: 40, centro: (width - size.width) / 2 }[place] ?? width - size.width - 40;
  page.drawImage(img, { x, y: 55, width: size.width, height: size.height });
  page.drawText(`Firmado por ${name} el ${new Date().toLocaleString("es-ES")}`.replace(/[^\x20-\xff]/g, " "), { x, y: 46, size: 6.5, font: await doc.embedFont(StandardFonts.Helvetica), color: rgb(0.25, 0.25, 0.3) });
  return new Blob([await doc.save()], { type: "application/pdf" });
}
export function MySign() {
  const app = useApp();
  const me = app.me.member;
  const [docs, again] = useLoad(() => list("sp_sign_docs", { user_id: me.user_id }));
  const [signing, setSigning] = useState(null), [busy, run] = useRun();
  const sign = (d, signature) => { setSigning(null); run(async () => {
    const signed = await stamp(await signedBlob(d.path), signature, me.full_name, d.place);
    const path = await upload(`${app.org.id}/firmas/${d.id}-firmado-${Date.now()}.pdf`, signed);
    await rpc("sp_sign_doc", { p_id: d.id, p_signed_path: path });
    again();
  }, "Documento firmado."); };
  const pending = (docs || []).filter((d) => d.status === "pendiente");
  return <>
    <Header eyebrow="CONTROL" title="Mis firmas" sub="Documentos que la empresa te pide firmar" />
    {pending.map((d) => <Panel key={d.id} title={d.title}><div className="actions">
      <Btn icon={Download} onClick={() => run(async () => download(await signedBlob(d.path), d.title + ".pdf"))}>Leer documento</Btn>
      <Btn gold icon={Pencil} disabled={busy} onClick={() => setSigning(d)}>Firmar</Btn></div></Panel>)}
    <Panel title="Historial"><SignList rows={docs?.filter((d) => d.status === "firmado")} /></Panel>
    {signing && <SignPad title={signing.title} onClose={() => setSigning(null)} onDone={(s) => sign(signing, s)} />}
  </>;
}
