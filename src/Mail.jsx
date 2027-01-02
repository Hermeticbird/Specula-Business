// Correo desde cualquier ficha o documento, con redacción asistida por IA.
import React, { useState } from "react";
import { Sparkles, Send, ExternalLink } from "lucide-react";
import { ai, api, insert, uid, download, list, fecha } from "./core.js";
import { buildPdf, pdfName } from "./pdf.js";
import { Modal, Fields, Btn, useApp, useRun, useLoad, Table } from "./ui.jsx";

const toBase64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });

// target: { to, subject, body, doc (opcional, para adjuntar), client_id, supplier_id, ref_kind, ref_id }
export function Composer({ target, onClose }) {
  const app = useApp();
  const [v, setV] = useState({ to: target.to || "", subject: target.subject || "", attach: Boolean(target.doc),
    body: target.body || `Buenos días:\n\n${target.doc ? "Le enviamos el documento adjunto." : ""}\n\nUn saludo,\n${app.me.member.full_name}\n${app.brand?.company_name || app.org.name}`, idea: "" });
  const [busy, run] = useRun();
  const valid = () => { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.to.trim())) throw new Error("Escribe un correo válido."); if (!v.subject.trim()) throw new Error("Falta el asunto."); };
  const log = (via) => insert("sp_biz_emails", { id: uid(), to_email: v.to.trim(), subject: v.subject, body: v.body, via,
    client_id: target.client_id || null, supplier_id: target.supplier_id || null, ref_kind: target.ref_kind || null, ref_id: target.ref_id || null });
  const file = async () => (v.attach && target.doc ? { name: pdfName(target.doc), blob: await buildPdf(app, target.doc) } : null);

  const send = () => run(async () => {
    valid();
    const f = await file();
    await api("email", { to: v.to.trim(), subject: v.subject, body: v.body, attachment: f && { name: f.name, content: await toBase64(f.blob) } });
    await log("servidor"); onClose();
  }, "Correo enviado.");
  const openMail = () => run(async () => {
    valid();
    const f = await file();
    if (f) download(f.blob, f.name);
    location.href = `mailto:${encodeURIComponent(v.to.trim())}?subject=${encodeURIComponent(v.subject)}&body=${encodeURIComponent(v.body.slice(0, 1800))}`;
    await log("correo"); onClose();
  }, v.attach && target.doc ? "PDF descargado: adjúntalo en tu correo antes de enviar." : "Correo preparado.");
  const write = () => run(async () => {
    const body = await ai("correo", `Asunto: ${v.subject}\n\nBorrador:\n${v.body}\n\nQué quiero conseguir: ${v.idea || "mejorar la redacción"}`);
    setV((x) => ({ ...x, body }));
  }, "La IA ha retocado el texto. Léelo antes de enviar.");

  return (
    <Modal title="Enviar correo" onClose={onClose} wide>
      <Fields value={v} onChange={setV} fields={[{ k: "to", label: "Para", type: "email" }, { k: "subject", label: "Asunto" },
        { k: "body", label: "Mensaje", type: "textarea", rows: 10 }, { k: "idea", label: "¿Qué quieres que haga la IA? (opcional)", wide: true },
        target.doc && { k: "attach", label: `Adjuntar ${pdfName(target.doc)}`, type: "check" }]} />
      <div className="modal-actions">
        <Btn icon={Sparkles} disabled={busy} onClick={write}>Redactar con IA</Btn><span className="grow" />
        <Btn icon={ExternalLink} disabled={busy} onClick={openMail}>Abrir en mi correo</Btn>
        <Btn gold icon={Send} disabled={busy} onClick={send}>Enviar desde Specula</Btn>
      </div>
    </Modal>
  );
}

export function MailLog({ match }) {
  const [rows] = useLoad(() => list("sp_biz_emails", match), [JSON.stringify(match)]);
  return <Table rows={rows} empty="No hay correos registrados." cols={[{ t: "Fecha", r: (r) => fecha(r.created_at), v: (r) => r.created_at }, { t: "Para", r: (r) => r.to_email }, { t: "Asunto", r: (r) => r.subject }, { t: "Medio", r: (r) => (r.via === "servidor" ? "Enviado por Specula" : "Preparado en tu correo") }]} />;
}
