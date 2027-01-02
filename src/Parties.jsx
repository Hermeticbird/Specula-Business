// Clientes y proveedores: misma estructura, todo enlazado desde la ficha.
import React, { useState } from "react";
import { Plus, Pencil, Mail, Download, ArrowLeft } from "lucide-react";
import { list, insert, update, rpc, uid, euros, fecha, csv } from "./core.js";
import { savePdf } from "./pdf.js";
import { Header, Btn, Panel, Table, Tabs, Badge, FormModal, KV, useApp, useLoad } from "./ui.jsx";
import { Composer, MailLog } from "./Mail.jsx";
import { DocTable, QuoteTable, NoteTable, KINDS, qnum, anum, overdue } from "./Docs.jsx";
import { JobTable, InstallationTable, InstallationForm } from "./Work.jsx";
import { Files } from "./Files.jsx";

const FIELDS = [{ k: "name", label: "Nombre o razón social", required: true, wide: true }, { k: "tax_id", label: "CIF / NIF" }, { k: "contact", label: "Persona de contacto" },
  { k: "phone", label: "Teléfono", type: "tel" }, { k: "email", label: "Correo", type: "email" }, { k: "address", label: "Dirección completa", wide: true }];

export function Parties({ id, tab, side }) {
  const app = useApp();
  const client = side === "venta";
  const page = client ? "clients" : "suppliers", table = client ? "sp_clients" : "sp_suppliers";
  const all = client ? app.clients : app.suppliers;
  const [edit, setEdit] = useState(null);
  const [docs] = useLoad(() => list("sp_biz_docs", { side }), [side]);
  const form = edit && <FormModal title={edit.id ? "Editar ficha" : client ? "Nuevo cliente" : "Nuevo proveedor"} onClose={() => setEdit(null)} initial={edit}
    fields={client ? FIELDS : [...FIELDS, { k: "notes", label: "Notas", type: "textarea" }]}
    onSave={async (v) => {
      const row = Object.fromEntries(["name", "tax_id", "contact", "phone", "email", "address", ...(client ? [] : ["notes"])].map((k) => [k, v[k] || null]));
      const nid = edit.id || uid();
      if (edit.id) await update(table, edit.id, row); else await insert(table, { id: nid, ...row });
      await app.reload(page);
      if (!edit.id) app.go(page, nid);
    }} />;

  if (!id) {
    const debt = (p) => (docs || []).filter((d) => (client ? d.client_id : d.supplier_id) === p.id && d.kind === "factura" && !["borrador", "anulada"].includes(d.status)).reduce((a, d) => a + d.total_cents - d.paid_cents, 0);
    const count = (p, k) => (docs || []).filter((d) => (client ? d.client_id : d.supplier_id) === p.id && d.kind === k).length;
    return <>
      <Header eyebrow="GESTIÓN" title={client ? "Clientes" : "Proveedores"} sub="Pulsa una fila para ver todo lo relacionado">
        <Btn icon={Download} onClick={() => csv(page, ["Nombre", "CIF", "Contacto", "Teléfono", "Correo", "Dirección"], all.map((p) => [p.name, p.tax_id, p.contact, p.phone, p.email, p.address]))}>CSV</Btn>
        <Btn gold icon={Plus} onClick={() => setEdit({})}>{client ? "Nuevo cliente" : "Nuevo proveedor"}</Btn></Header>
      <Panel><Table rows={all} onRow={(p) => app.go(page, p.id)} cols={[
        client && { t: "Nº", r: (p) => p.code }, { t: "Nombre", r: (p) => p.name }, { t: "CIF / NIF", r: (p) => p.tax_id }, { t: "Teléfono", r: (p) => p.phone },
        client && { t: "Instalaciones", r: (p) => app.installations.filter((i) => i.client_id === p.id).length },
        { t: "Facturas", r: (p) => count(p, "factura") },
        { t: client ? "Pendiente de cobro" : "Pendiente de pago", right: true, r: (p) => euros(debt(p)), v: debt }].filter(Boolean)} /></Panel>
      {form}
    </>;
  }
  const p = all.find((x) => x.id === id);
  if (!p) return <p className="empty">Ficha no encontrada.</p>;
  return <><Hub p={p} side={side} tab={tab || "datos"} docs={(docs || []).filter((d) => (client ? d.client_id : d.supplier_id) === p.id)} onEdit={() => setEdit(p)} />{form}</>;
}

function Hub({ p, side, tab, docs, onEdit }) {
  const app = useApp();
  const client = side === "venta", page = client ? "clients" : "suppliers", key = client ? "client_id" : "supplier_id";
  const [mail, setMail] = useState(false), [site, setSite] = useState(false);
  const [quotes] = useLoad(async () => (client ? (await rpc("sp_quote_list")).filter((q) => q.client_id === p.id) : []), [p.id]);
  const [notes] = useLoad(() => (client ? list("sp_delivery_notes", { client_id: p.id }) : Promise.resolve([])), [p.id]);
  const [jobs] = useLoad(() => (client ? list("sp_work_orders", { client_id: p.id }, "scheduled_on") : Promise.resolve([])), [p.id]);
  const sites = app.installations.filter((i) => i.client_id === p.id);
  const of = (k) => docs.filter((d) => d.kind === k);
  const debt = of("factura").filter((d) => !["borrador", "anulada"].includes(d.status)).reduce((a, d) => a + d.total_cents - d.paid_cents, 0);
  const late = docs.filter(overdue).length;
  const tabs = client
    ? [["datos", "Resumen"], ["instalaciones", "Instalaciones", sites.length], ["presupuestos", "Presupuestos", quotes?.length], ["albaranes", "Albaranes", notes?.length], ["facturas", "Facturas", of("factura").length],
      ["trabajos", "Trabajos", jobs?.length], ["archivos", "Archivos"], ["correos", "Correos"]]
    : [["datos", "Resumen"], ["pedidos", "Pedidos", of("pedido").length], ["albaranes", "Albaranes", of("albaran").length], ["presupuestos", "Presupuestos", of("presupuesto").length],
      ["facturas", "Facturas", of("factura").length], ["archivos", "Archivos"], ["correos", "Correos"]];
  const fileDoc = () => ({ kind: "informe", title: client ? "Ficha de cliente" : "Ficha de proveedor", number: client && p.code ? "Nº " + p.code : "",
    to: { label: client ? "Cliente" : "Proveedor", lines: [p.name, p.tax_id, p.address, [p.phone, p.email].filter(Boolean).join(" · "), p.contact] },
    blocks: [client && sites.length && { h: "Instalaciones" }, client && sites.length && { table: { cols: [{ t: "Nombre", w: 200 }, { t: "Dirección", w: 300 }], rows: sites.map((i) => [i.name, i.address]) } },
      client && quotes?.length && { h: "Presupuestos" }, client && quotes?.length && { table: { cols: [{ t: "Número", w: 90 }, { t: "Fecha", w: 90 }, { t: "Trabajo", w: 240 }, { t: "Estado", w: 90 }], rows: quotes.map((q) => [qnum(q), fecha(q.created_at), q.work_type, q.status]) } },
      notes?.length && { h: "Albaranes" }, notes?.length && { table: { cols: [{ t: "Número", w: 100 }, { t: "Fecha", w: 100 }, { t: "Trabajo", w: 300 }], rows: notes.map((n) => [anum(n), fecha(n.created_at), n.work_done]) } },
      docs.length && { h: "Facturas y documentos" }, docs.length && { table: { cols: [{ t: "Tipo", w: 80 }, { t: "Número", w: 100 }, { t: "Fecha", w: 80 }, { t: "Estado", w: 80 }, { t: "Total", w: 90, right: true }], rows: docs.map((d) => [KINDS[d.kind], d.number, fecha(d.doc_date), d.status, euros(d.total_cents)]) } }] });
  const add = (kind) => app.go(kind === "pedido" ? "orders" : "invoices", "new", `${side}.${kind}.${p.id}`);
  const docPanel = (kind, label) => <Panel title={label} actions={<Btn small gold icon={Plus} onClick={() => add(kind)}>Nuevo</Btn>}><DocTable docs={of(kind)} /></Panel>;
  return <>
    <Header eyebrow={client ? `CLIENTE ${p.code || ""}` : "PROVEEDOR"} title={p.name} sub={[p.tax_id, p.address].filter(Boolean).join(" · ")}>
      <Btn icon={ArrowLeft} onClick={() => app.go(page)}>Volver</Btn><Btn icon={Pencil} onClick={onEdit}>Editar</Btn>
      <Btn icon={Download} onClick={() => savePdf(app, fileDoc()).catch((e) => app.toast(e.message))}>PDF</Btn><Btn icon={Mail} onClick={() => setMail(true)}>Correo</Btn>
    </Header>
    <Tabs tabs={tabs} value={tab} onChange={(t) => app.go(page, p.id, t)} />
    {tab === "datos" && <>
      <Panel title="Datos"><KV items={[["Contacto", p.contact], ["Teléfono", p.phone && <a href={"tel:" + p.phone}>{p.phone}</a>], ["Correo", p.email], ["Dirección", p.address && <a target="_blank" rel="noreferrer noopener" href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(p.address)}>{p.address}</a>], ["Notas", p.notes || undefined]]} /></Panel>
      <div className="cards">
        {tabs.slice(1, -2).map(([k, t, n]) => <button key={k} className="card" onClick={() => app.go(page, p.id, k)}><b>{n || 0}</b><span>{t}</span></button>)}
        <button className={"card" + (late ? " alert" : "")} onClick={() => app.go(page, p.id, "facturas")}><b>{euros(debt)}</b><span>{client ? "Pendiente de cobro" : "Pendiente de pago"}{late ? ` · ${late} vencida(s)` : ""}</span></button>
      </div></>}
    {tab === "instalaciones" && <Panel title="Instalaciones" actions={<Btn small gold icon={Plus} onClick={() => setSite(true)}>Nueva instalación</Btn>}><InstallationTable rows={sites} /></Panel>}
    {tab === "presupuestos" && (client ? <Panel title="Presupuestos" actions={<Btn small gold icon={Plus} onClick={() => app.go("quotes", "new", p.id)}>Nuevo</Btn>}><QuoteTable quotes={quotes} /></Panel> : docPanel("presupuesto", "Presupuestos recibidos"))}
    {tab === "albaranes" && (client ? <Panel title="Albaranes"><NoteTable notes={notes} /></Panel> : docPanel("albaran", "Albaranes recibidos"))}
    {tab === "pedidos" && docPanel("pedido", "Pedidos")}
    {tab === "facturas" && docPanel("factura", "Facturas")}
    {tab === "trabajos" && <Panel title="Trabajos"><JobTable jobs={jobs} /></Panel>}
    {tab === "archivos" && <Files entity={client ? "cliente" : "proveedor"} entityId={p.id} folders={["General", "Contratos", "Certificados", "Fotos", "Informes"]} />}
    {tab === "correos" && <Panel title="Correos" actions={<Btn small gold icon={Mail} onClick={() => setMail(true)}>Nuevo correo</Btn>}><MailLog match={{ [key]: p.id }} /></Panel>}
    {mail && <Composer onClose={() => setMail(false)} target={{ to: p.email, [key]: p.id, ref_kind: "ficha" }} />}
    {site && <InstallationForm initial={{ client_id: p.id, address: p.address }} onClose={() => setSite(false)} />}
  </>;
}
