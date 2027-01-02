// Almacén, vehículos, documentación, asistente y configuración.
import React, { useState } from "react";
import { Plus, Download, Upload, Sparkles, Trash2 } from "lucide-react";
import { supabase, list, insert, update, remove, upsert, rpc, uid, euros, toCents, fromCents, fecha, hoy, num, csv, upload, signedBlob, download, checkFile, ext, ai, explain, FILE_TYPES } from "./core.js";
import { savePdf, listDoc, buildPdf } from "./pdf.js";
import { Header, Btn, Panel, Table, FormModal, Fields, Badge, useApp, useLoad, useRun } from "./ui.jsx";
import { Files } from "./Files.jsx";

// Lista + formulario para los registros sencillos (almacén y vehículos).
function Records({ kind, title, sub, fields, cols, pdfCols, pdfRow, toRow, extra }) {
  const app = useApp();
  const [rows, again] = useLoad(() => list("sp_biz_records", { kind }, "title", true), [kind]);
  const [form, setForm] = useState(null);
  return <>
    <Header eyebrow="OPERACIONES" title={title} sub={sub}>
      <Btn icon={Download} onClick={() => csv(title, pdfCols.map((c) => c.t), (rows || []).map(pdfRow))}>CSV</Btn>
      <Btn icon={Download} onClick={() => savePdf(app, listDoc(title, pdfCols, (rows || []).map(pdfRow))).catch((e) => app.toast(e.message))}>PDF</Btn>
      <Btn gold icon={Plus} onClick={() => setForm({})}>Nuevo</Btn></Header>
    <Panel><Table rows={rows} onRow={(r) => setForm({ id: r.id, title: r.title, ...r.data })} cols={cols} /></Panel>
    {extra}
    {form && <FormModal title={form.id ? form.title : "Nuevo"} onClose={() => setForm(null)} initial={form} fields={fields}
      onDelete={form.id ? async () => { await remove("sp_biz_records", form.id); again(); } : undefined}
      onSave={async (v) => { const row = { title: v.title, data: toRow(v) }; if (form.id) await update("sp_biz_records", form.id, row); else await insert("sp_biz_records", { id: uid(), kind, ...row }); again(); }} />}
  </>;
}

export function Inventory() {
  const app = useApp();
  const supplier = (id) => app.suppliers.find((s) => s.id === id)?.name || "";
  return <Records kind="almacen" title="Almacén" sub="Existencias, precios y avisos de mínimo"
    fields={[{ k: "title", label: "Material", required: true, wide: true, list: app.catalog.filter((c) => c.kind === "equipo").map((c) => c.name) }, { k: "ref", label: "Referencia" }, { k: "qty", label: "Cantidad", type: "number", required: true }, { k: "unit", label: "Unidad", list: ["ud", "m", "kg", "l", "caja"] },
      { k: "min", label: "Stock mínimo", type: "number" }, { k: "price", label: "Coste unitario €" }, { k: "location", label: "Ubicación" }, { k: "supplier_id", label: "Proveedor", type: "select", options: app.suppliers.map((s) => [s.id, s.name]) }]}
    toRow={(v) => ({ ref: v.ref || null, qty: num(v.qty), unit: v.unit || "ud", min: num(v.min), price_cents: v.price === undefined ? v.price_cents ?? null : toCents(v.price), price: v.price ?? fromCents(v.price_cents), location: v.location || null, supplier_id: v.supplier_id || null })}
    cols={[{ t: "Material", r: (r) => r.title }, { t: "Referencia", r: (r) => r.data.ref }, { t: "Cantidad", right: true, r: (r) => `${r.data.qty} ${r.data.unit}`, v: (r) => r.data.qty }, { t: "Mínimo", right: true, r: (r) => r.data.min },
      { t: "Aviso", r: (r) => (num(r.data.qty) <= num(r.data.min) ? <Badge s="reponer" /> : "") }, { t: "Proveedor", r: (r) => supplier(r.data.supplier_id) }, { t: "Valor", right: true, r: (r) => euros((r.data.price_cents || 0) * num(r.data.qty)) }]}
    pdfCols={[{ t: "Material", w: 160 }, { t: "Referencia", w: 80 }, { t: "Cantidad", w: 60 }, { t: "Mínimo", w: 50 }, { t: "Proveedor", w: 120 }]}
    pdfRow={(r) => [r.title, r.data.ref, `${r.data.qty} ${r.data.unit}`, String(r.data.min ?? ""), supplier(r.data.supplier_id)]} />;
}

export function Vehicles() {
  const app = useApp();
  const person = (id) => app.team.find((m) => m.user_id === id)?.full_name || "";
  return <Records kind="vehiculo" title="Vehículos" sub="Asignación, kilómetros, ITV y seguro (avisan en la agenda)"
    fields={[{ k: "title", label: "Vehículo", required: true }, { k: "plate", label: "Matrícula", required: true }, { k: "user_id", label: "Asignado a", type: "select", options: app.team.map((m) => [m.user_id, m.full_name]) }, { k: "km", label: "Kilómetros", type: "number" },
      { k: "itv", label: "Próxima ITV", type: "date" }, { k: "insurance", label: "Vence el seguro", type: "date" }, { k: "state", label: "Estado", type: "select", options: ["Disponible", "Asignado", "En mantenimiento", "Baja"].map((x) => [x, x]) }, { k: "notes", label: "Averías y notas", type: "textarea" }]}
    toRow={(v) => Object.fromEntries(["plate", "user_id", "km", "itv", "insurance", "state", "notes"].map((k) => [k, v[k] || null]))}
    cols={[{ t: "Vehículo", r: (r) => r.title }, { t: "Matrícula", r: (r) => r.data.plate }, { t: "Asignado a", r: (r) => person(r.data.user_id) }, { t: "Km", right: true, r: (r) => r.data.km }, { t: "ITV", r: (r) => fecha(r.data.itv) }, { t: "Seguro", r: (r) => fecha(r.data.insurance) }, { t: "Estado", r: (r) => r.data.state }]}
    pdfCols={[{ t: "Vehículo", w: 120 }, { t: "Matrícula", w: 70 }, { t: "Asignado", w: 110 }, { t: "Km", w: 50 }, { t: "ITV", w: 70 }, { t: "Seguro", w: 70 }]}
    pdfRow={(r) => [r.title, r.data.plate, person(r.data.user_id), String(r.data.km ?? ""), fecha(r.data.itv), fecha(r.data.insurance)]}
    extra={<Files entity="vehiculo" title="Documentación de vehículos" folders={["Permisos", "Seguro", "ITV", "Facturas de taller"]} />} />;
}

export function Documents() {
  const app = useApp();
  const [docs, again] = useLoad(() => list("sp_docs"));
  const [add, setAdd] = useState(false), [, run] = useRun();
  return <>
    <Header eyebrow="OPERACIONES" title="Documentación" sub="Manuales para los técnicos y archivo privado de la empresa"><Btn gold icon={Upload} onClick={() => setAdd(true)}>Subir manual</Btn></Header>
    <Panel title="Manuales y procedimientos (los ven los técnicos)"><Table rows={docs} empty="Sin manuales." cols={[{ t: "Título", r: (d) => d.title }, { t: "Tipo", r: (d) => d.kind }, { t: "Marca", r: (d) => d.brand }, { t: "Visible", r: (d) => (d.office_only ? "Solo oficina" : "Todos") },
      { t: "", r: (d) => <span className="row-actions"><Btn small onClick={() => run(async () => download(await signedBlob(d.path), d.title + ".pdf"))}>Abrir</Btn><Btn small danger icon={Trash2} aria-label="Quitar" onClick={() => confirm("¿Quitar este manual?") && run(async () => { await remove("sp_docs", d.id); again(); })} /></span> }]} /></Panel>
    <Files entity="empresa" title="Archivo de empresa (solo oficina)" folders={["Contratos", "Certificados", "Seguros", "Fiscal", "Prevención"]} />
    {add && <FormModal title="Subir manual en PDF" onClose={() => setAdd(false)} initial={{ kind: "manual" }}
      fields={[{ k: "file", label: "PDF", type: "file", accept: "application/pdf", required: true, wide: true }, { k: "title", label: "Título", required: true }, { k: "kind", label: "Tipo", type: "select", options: ["manual", "ficha", "procedimiento", "otro"].map((x) => [x, x]) }, { k: "brand", label: "Marca" }, { k: "office_only", label: "Solo oficina", type: "check" }, { k: "content", label: "Texto clave para que la IA lo encuentre (opcional)", type: "textarea" }]}
      onSave={async (v) => {
        const f = checkFile(v.file);
        const path = await upload(`${app.org.id}/${v.office_only ? "oficina/docs" : "docs"}/${uid()}.${ext(f)}`, f);
        await insert("sp_docs", { id: uid(), title: v.title, kind: v.kind || "manual", brand: v.brand || null, office_only: Boolean(v.office_only), content: v.content || null, path });
        again();
      }} />}
  </>;
}

export function Assistant() {
  const app = useApp();
  const [chat, setChat] = useState([]), [text, setText] = useState(""), [busy, run] = useRun();
  const context = async () => {
    const [docs, jobs, records, posts] = await Promise.all([list("sp_biz_docs"), list("sp_work_orders", {}, "scheduled_on"), list("sp_biz_records"), list("sp_posts")]);
    const c = (id) => app.clients.find((x) => x.id === id)?.name, s = (id) => app.suppliers.find((x) => x.id === id)?.name;
    return JSON.stringify({ hoy: hoy(), clientes: app.clients.length,
      facturas: docs.filter((d) => d.kind === "factura").slice(0, 80).map((d) => [d.number, d.side, c(d.client_id) || s(d.supplier_id), d.total_cents / 100, d.paid_cents / 100, d.due_on, d.status]),
      trabajos: jobs.filter((j) => !["hecho", "anulado"].includes(j.status)).slice(0, 60).map((j) => [j.scheduled_on, c(j.client_id), j.work_type, app.team.find((m) => m.user_id === j.assigned_to)?.full_name, j.status]),
      almacen_bajo: records.filter((r) => r.kind === "almacen" && num(r.data.qty) <= num(r.data.min)).map((r) => r.title),
      urgencias: posts.filter((p) => p.status !== "cerrado").slice(0, 30).map((p) => [p.title, p.client_name, p.priority]),
      revisiones: app.installations.filter((i) => i.next_quarterly || i.next_annual).slice(0, 60).map((i) => [i.name, i.next_quarterly, i.next_annual]) });
  };
  const ask = (q) => run(async () => {
    const answer = await ai("preguntar", q, { context: await context() });
    setChat((x) => [...x, { q, a: answer }]); setText("");
  });
  const ideas = ["¿Qué facturas tengo vencidas y a quién reclamo primero?", "Resume los trabajos abiertos por técnico", "¿Qué revisiones tocan en las próximas semanas?", "Prepárame un plan para esta semana"];
  return <>
    <Header eyebrow="CONTROL" title="SPECULA AI" sub="Pregunta sobre los datos de tu empresa" />
    <Panel>
      {!chat.length && <div className="chips">{ideas.map((i) => <button key={i} disabled={busy} onClick={() => ask(i)}>{i}</button>)}</div>}
      <div className="messages">{chat.map((m, i) => <React.Fragment key={i}><div className="msg mine"><p>{m.q}</p></div><div className="msg"><p className="pre">{m.a}</p></div></React.Fragment>)}</div>
      <form className="ai-row" onSubmit={(e) => { e.preventDefault(); if (text.trim()) ask(text); }}><input aria-label="Pregunta" placeholder="Escribe tu pregunta…" value={text} onChange={(e) => setText(e.target.value)} /><button className="btn gold" disabled={busy}><Sparkles size={16} />{busy ? "Pensando…" : "Preguntar"}</button></form>
      <p className="hint">La IA puede equivocarse: comprueba las cifras en sus pantallas.</p>
    </Panel>
  </>;
}

export function Settings() {
  const app = useApp();
  const owner = app.me.member.role === "owner";
  const [brand, setBrand] = useState(app.brand || { company_name: app.org.name, color: "#a8842c" });
  const [pay, setPay] = useState({ due_days: 30, quote_days: 30, ...app.settings });
  const [prefs, setPrefs] = useState({ vat: 21, tech_can_quotes: true, tech_sees_prices: false, tech_can_assign: true, require_location: true, ...app.prefs });
  const [busy, run] = useRun();
  const saveBrand = () => run(async () => {
    let logo_path = brand.logo_path || null;
    if (brand.file) { const f = checkFile(brand.file); if (f.type === "application/pdf") throw new Error("El logo debe ser JPG o PNG."); logo_path = await upload(`${app.org.id}/marca/${uid()}.${ext(f)}`, f); }
    const row = { org_id: app.org.id, logo_path, ...Object.fromEntries(["company_name", "address", "phone", "email", "web", "color", "footer"].map((k) => [k, brand[k] || null])) };
    await upsert("sp_branding", row, "org_id"); await app.reload("brand");
  }, "Datos de empresa guardados.");
  const backup = () => run(async () => {
    const tables = ["sp_clients", "sp_suppliers", "sp_installations", "sp_elements", "sp_biz_docs", "sp_biz_payments", "sp_biz_records", "sp_delivery_notes", "sp_work_orders", "sp_biz_templates", "sp_labs_equipment"];
    const data = { fecha: new Date().toISOString(), empresa: app.org, presupuestos: await rpc("sp_quote_list"), catalogo: app.catalog };
    for (const t of tables) data[t] = await list(t, {}, t === "sp_biz_payments" ? "paid_on" : "created_at", true);
    download(new Blob([JSON.stringify(data, null, 1)], { type: "application/json" }), `specula-copia-${hoy()}.json`);
  }, "Copia descargada.");
  return <>
    <Header eyebrow="CONTROL" title="Configuración" sub={`${app.org.name} · ${app.org.tax_id} · Plan ${app.me.sub.plan_name}`} />
    {!owner && <p className="hint">Los datos de empresa y permisos solo los cambia el responsable.</p>}
    <Panel title="Datos que salen en los documentos">
      <Fields value={brand} onChange={setBrand} fields={[{ k: "company_name", label: "Nombre comercial" }, { k: "address", label: "Dirección fiscal" }, { k: "phone", label: "Teléfono" }, { k: "email", label: "Correo" }, { k: "web", label: "Web" }, { k: "color", label: "Color de los documentos", type: "color" }, { k: "file", label: "Logo (JPG o PNG)", type: "file", accept: "image/png,image/jpeg" }, { k: "footer", label: "Pie de página (registro mercantil, etc.)", wide: true }]} />
      <div className="actions end"><Btn gold disabled={busy || !owner} onClick={saveBrand}>Guardar</Btn></div>
    </Panel>
    <Panel title="Facturas y presupuestos">
      <Fields value={pay} onChange={setPay} fields={[{ k: "iban", label: "IBAN para cobrar (sale en tus facturas)" }, { k: "payment_terms", label: "Forma de pago", list: ["Transferencia a 30 días", "Domiciliación bancaria", "Contado"] }, { k: "due_days", label: "Días hasta el vencimiento", type: "number" }, { k: "quote_days", label: "Validez del presupuesto (días)", type: "number" }]} />
      <div className="actions end"><Btn gold disabled={busy} onClick={() => run(async () => { await upsert("sp_biz_settings", { org_id: app.org.id, data: pay }, "org_id"); await app.reload("settings"); }, "Guardado.")}>Guardar</Btn></div>
    </Panel>
    <Panel title="Qué pueden hacer los técnicos en Comercial">
      <Fields value={prefs} onChange={setPrefs} fields={[{ k: "tech_can_quotes", label: "Crear presupuestos", type: "check" }, { k: "tech_sees_prices", label: "Ver precios", type: "check" }, { k: "tech_can_assign", label: "Asignar trabajos", type: "check" }, { k: "require_location", label: "Ubicación obligatoria al fichar", type: "check" }, { k: "vat", label: "IVA por defecto %", type: "number" }, { k: "office_email", label: "Correo de la oficina", type: "email" }, { k: "quote_terms", label: "Condiciones de los presupuestos", type: "textarea", improve: true }]} />
      <div className="actions end"><Btn gold disabled={busy || !owner} onClick={() => run(async () => {
        const row = { org_id: app.org.id, ...Object.fromEntries(["tech_can_quotes", "tech_sees_prices", "tech_can_assign", "require_location", "office_email", "quote_terms"].map((k) => [k, prefs[k] ?? null])), vat: num(prefs.vat, 21) };
        const { data } = await supabase.from("sp_org_prefs").select("org_id").maybeSingle();
        if (data) await update("sp_org_prefs", app.org.id, row, "org_id"); else await insert("sp_org_prefs", row);
        await app.reload("prefs");
      }, "Guardado.")}>Guardar</Btn></div>
    </Panel>
    <Panel title="Copia de tus datos"><p className="hint">Descarga un archivo con los datos principales. Los archivos subidos no van incluidos.</p><Btn icon={Download} disabled={busy} onClick={backup}>Descargar copia</Btn></Panel>
  </>;
}
