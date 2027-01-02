// Contabilidad de gestión, tesorería, gastos e informes. Todo sale de los documentos reales.
import React, { useState } from "react";
import { Plus, Download } from "lucide-react";
import { list, insert, update, remove, uid, euros, toCents, fromCents, fecha, hoy, addDays, csv, num } from "./core.js";
import { savePdf, listDoc } from "./pdf.js";
import { Header, Btn, Panel, Table, FormModal, Badge, useApp, useLoad } from "./ui.jsx";
import { DocTable, overdue, qnum, anum, totals } from "./Docs.jsx";
import { rpc } from "./core.js";
import { workedHours, hm } from "./Team.jsx";

const useMoney = () => useLoad(async () => {
  const [docs, records, payments] = await Promise.all([list("sp_biz_docs", {}, "doc_date", true), list("sp_biz_records", { kind: "movimiento" }, "on_date", true), list("sp_biz_payments", {}, "paid_on", true)]);
  return { docs, records, payments };
});
function Range({ from, to, setFrom, setTo }) {
  return <div className="filters"><label>Desde<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label>Hasta<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></div>;
}
const issued = (d) => d.kind === "factura" && !["borrador", "anulada"].includes(d.status);

export function Accounting() {
  const app = useApp();
  const [d] = useMoney();
  const [from, setFrom] = useState(hoy().slice(0, 4) + "-01-01"), [to, setTo] = useState(hoy());
  const inside = (x) => x >= from && x <= to;
  const name = (x) => (x.side === "venta" ? app.clients.find((c) => c.id === x.client_id) : app.suppliers.find((c) => c.id === x.supplier_id))?.name || "";
  const rows = !d ? null : [
    ...d.docs.filter((x) => issued(x) && inside(x.doc_date)).map((x) => ({ id: x.id, date: x.doc_date, type: x.side === "venta" ? "Ingreso" : "Gasto", concept: `Factura ${x.number || ""} · ${name(x)}`, base: x.base_cents, tax: x.tax_cents, total: x.total_cents })),
    ...d.records.filter((r) => inside(r.on_date)).map((r) => { const total = r.data.cents || 0, tax = Math.round(total - total / (1 + num(r.data.vat) / 100)); return { id: r.id, date: r.on_date, type: r.data.type === "ingreso" ? "Ingreso" : "Gasto", concept: r.title, base: total - tax, tax, total }; }),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const sum = (type, key) => (rows || []).filter((r) => r.type === type).reduce((a, r) => a + r[key], 0);
  const summary = [["Ingresos (base)", sum("Ingreso", "base")], ["Gastos (base)", sum("Gasto", "base")], ["Resultado", sum("Ingreso", "base") - sum("Gasto", "base")],
    ["IVA repercutido", sum("Ingreso", "tax")], ["IVA soportado", sum("Gasto", "tax")], ["Diferencia de IVA", sum("Ingreso", "tax") - sum("Gasto", "tax")]];
  const cols = [{ t: "Fecha", w: 70 }, { t: "Tipo", w: 55 }, { t: "Concepto", w: 200 }, { t: "Base", w: 60, right: true }, { t: "IVA", w: 50, right: true }, { t: "Total", w: 70, right: true }];
  const body = () => rows.map((r) => [fecha(r.date), r.type, r.concept, euros(r.base), euros(r.tax), euros(r.total)]);
  return <>
    <Header eyebrow="GESTIÓN" title="Contabilidad" sub="Libro de ingresos y gastos para ti y tu asesoría">
      <Btn icon={Download} onClick={() => csv("libro", ["Fecha", "Tipo", "Concepto", "Base", "IVA", "Total"], rows.map((r) => [r.date, r.type, r.concept, r.base / 100, r.tax / 100, r.total / 100]))}>CSV</Btn>
      <Btn icon={Download} onClick={() => savePdf(app, { ...listDoc("Libro de ingresos y gastos", cols, body(), [{ totals: summary.map(([k, v]) => [k, euros(v), k === "Resultado"]) }]), meta: [["Periodo", `${fecha(from)} a ${fecha(to)}`]] }).catch((e) => app.toast(e.message))}>PDF</Btn></Header>
    <Panel><Range {...{ from, to, setFrom, setTo }} /></Panel>
    <div className="cards">{summary.map(([k, v]) => <div key={k} className="card"><b>{euros(v)}</b><span>{k}</span></div>)}</div>
    <Panel title="Apuntes"><Table rows={rows} cols={[{ t: "Fecha", r: (r) => fecha(r.date), v: (r) => r.date }, { t: "Tipo", r: (r) => r.type }, { t: "Concepto", r: (r) => r.concept }, { t: "Base", right: true, r: (r) => euros(r.base), v: (r) => r.base }, { t: "IVA", right: true, r: (r) => euros(r.tax), v: (r) => r.tax }, { t: "Total", right: true, r: (r) => euros(r.total), v: (r) => r.total }]} /></Panel>
    <p className="hint">Es un resumen de gestión. No sustituye a la contabilidad oficial ni a las declaraciones que prepara tu asesoría.</p>
  </>;
}

export function Treasury() {
  const [d] = useMoney();
  const open = (side) => d?.docs.filter((x) => x.side === side && issued(x) && x.total_cents !== x.paid_cents);
  const sum = (rows) => (rows || []).reduce((a, x) => a + x.total_cents - x.paid_cents, 0);
  const next = addDays(hoy(), 30);
  const soon = (side) => sum(open(side)?.filter((x) => x.due_on && x.due_on <= next));
  const month = hoy().slice(0, 7);
  const moved = (side) => (d?.payments || []).filter((p) => p.paid_on.startsWith(month) && d.docs.find((x) => x.id === p.doc_id)?.side === side).reduce((a, p) => a + p.cents, 0);
  return <>
    <Header eyebrow="GESTIÓN" title="Tesorería" sub="Cobros y pagos pendientes. Pulsa una factura para registrar el movimiento" />
    <div className="cards">
      {[[sum(open("venta")), "Por cobrar"], [sum(open("compra")), "Por pagar"], [soon("venta") - soon("compra"), "Previsión a 30 días"], [moved("venta"), "Cobrado este mes"], [moved("compra"), "Pagado este mes"], [sum(open("venta")?.filter(overdue)), "Cobros vencidos"]].map(([v, t]) => <div key={t} className="card"><b>{euros(v)}</b><span>{t}</span></div>)}
    </div>
    <Panel title="Por cobrar"><DocTable docs={d && open("venta")} /></Panel>
    <Panel title="Por pagar"><DocTable docs={d && open("compra")} /></Panel>
  </>;
}

const CATEGORIES = ["Material", "Combustible", "Dietas", "Vehículos", "Herramientas", "Alquiler", "Suministros", "Seguros", "Nóminas", "Impuestos", "Subcontratas", "Otros"];
export function Expenses() {
  const app = useApp();
  const [rows, again] = useLoad(() => list("sp_biz_records", { kind: "movimiento" }, "on_date"));
  const [form, setForm] = useState(null);
  return <>
    <Header eyebrow="GESTIÓN" title="Gastos e ingresos" sub="Solo lo que no tiene factura en Facturación (así no se duplica)">
      <Btn icon={Download} onClick={() => csv("movimientos", ["Fecha", "Tipo", "Concepto", "Categoría", "Importe", "IVA %", "Estado"], (rows || []).map((r) => [r.on_date, r.data.type, r.title, r.data.category, (r.data.cents || 0) / 100, r.data.vat, r.status]))}>CSV</Btn>
      <Btn gold icon={Plus} onClick={() => setForm({ type: "gasto", on_date: hoy(), vat: 21, status: "pagado" })}>Nuevo apunte</Btn></Header>
    <Panel><Table rows={rows} onRow={(r) => setForm({ id: r.id, title: r.title, on_date: r.on_date, status: r.status, supplier_id: r.supplier_id, client_id: r.client_id, ...r.data, amount: fromCents(r.data.cents) })} cols={[
      { t: "Fecha", r: (r) => fecha(r.on_date), v: (r) => r.on_date }, { t: "Tipo", r: (r) => r.data.type }, { t: "Concepto", r: (r) => r.title }, { t: "Categoría", r: (r) => r.data.category },
      { t: "Estado", r: (r) => <Badge s={r.status} /> }, { t: "Importe", right: true, r: (r) => euros(r.data.cents), v: (r) => r.data.cents }]} /></Panel>
    {form && <FormModal title="Apunte" onClose={() => setForm(null)} initial={form}
      fields={[{ k: "type", label: "Tipo", type: "select", required: true, options: [["gasto", "Gasto"], ["ingreso", "Ingreso"]] }, { k: "title", label: "Concepto", required: true }, { k: "category", label: "Categoría", list: CATEGORIES },
        { k: "on_date", label: "Fecha", type: "date", required: true }, { k: "amount", label: "Importe con IVA €", required: true }, { k: "vat", label: "IVA %", type: "number" },
        { k: "status", label: "Estado", type: "select", options: [["pendiente", "Pendiente"], ["pagado", "Pagado"], ["cobrado", "Cobrado"]] }, { k: "method", label: "Forma de pago", list: ["Transferencia", "Efectivo", "Tarjeta", "Domiciliación"] },
        { k: "supplier_id", label: "Proveedor", type: "select", options: app.suppliers.map((s) => [s.id, s.name]) }, { k: "client_id", label: "Cliente", type: "select", options: app.clients.map((s) => [s.id, s.name]) }]}
      onDelete={form.id ? async () => { await remove("sp_biz_records", form.id); again(); } : undefined}
      onSave={async (v) => {
        const cents = toCents(v.amount);
        if (cents == null || !Number.isFinite(cents)) throw new Error("Importe no válido.");
        const row = { title: v.title, on_date: v.on_date, status: v.status, supplier_id: v.supplier_id || null, client_id: v.client_id || null, data: { type: v.type, category: v.category || null, cents, vat: num(v.vat), method: v.method || null } };
        if (form.id) await update("sp_biz_records", form.id, row); else await insert("sp_biz_records", { id: uid(), kind: "movimiento", ...row });
        again();
      }} />}
  </>;
}

// ---------- Informes ----------
export function Reports() {
  const app = useApp();
  const [type, setType] = useState("facturas"), [from, setFrom] = useState(hoy().slice(0, 4) + "-01-01"), [to, setTo] = useState(hoy());
  const inside = (x) => x && x.slice(0, 10) >= from && x.slice(0, 10) <= to;
  const client = (id) => app.clients.find((c) => c.id === id)?.name || "";
  const person = (id) => app.team.find((m) => m.user_id === id)?.full_name || "";
  const REPORTS = {
    facturas: ["Facturación emitida", ["Número", "Fecha", "Cliente", "Base", "IVA", "Total", "Estado"], async () => (await list("sp_biz_docs", { side: "venta", kind: "factura" }, "doc_date", true)).filter((d) => d.status !== "borrador" && inside(d.doc_date)).map((d) => [d.number, fecha(d.doc_date), client(d.client_id), euros(d.base_cents), euros(d.tax_cents), euros(d.total_cents), d.status])],
    deuda: ["Deuda por cliente", ["Cliente", "Facturas", "Pendiente"], async () => { const by = new Map(); for (const d of await list("sp_biz_docs", { side: "venta", kind: "factura" })) if (!["borrador", "anulada"].includes(d.status) && d.total_cents !== d.paid_cents) { const x = by.get(d.client_id) || [0, 0]; by.set(d.client_id, [x[0] + 1, x[1] + d.total_cents - d.paid_cents]); } return [...by].sort((a, b) => b[1][1] - a[1][1]).map(([id, [n, c]]) => [client(id), String(n), euros(c)]); }],
    presupuestos: ["Presupuestos", ["Número", "Fecha", "Cliente", "Trabajo", "Estado", "Total"], async () => (await rpc("sp_quote_list")).filter((q) => inside(q.created_at)).map((q) => [qnum(q), fecha(q.created_at), q.client_name, q.work_type, q.status, euros(totals(q.lines, q.vat).total)])],
    trabajos: ["Trabajos", ["Fecha", "Cliente", "Trabajo", "Técnico", "Estado"], async () => (await list("sp_work_orders", {}, "scheduled_on", true)).filter((j) => inside(j.scheduled_on)).map((j) => [fecha(j.scheduled_on), client(j.client_id), j.work_type, person(j.assigned_to), j.status])],
    albaranes: ["Albaranes", ["Número", "Fecha", "Cliente", "Trabajo realizado"], async () => (await list("sp_delivery_notes", {}, "created_at", true)).filter((n) => inside(n.created_at)).map((n) => [anum(n), fecha(n.created_at), client(n.client_id), n.work_done])],
    horas: ["Horas por persona", ["Persona", "Días", "Horas"], async () => { const rows = await rpc("sp_punch_list", { p_from: from, p_to: to }); const by = new Map(); for (const r of rows) by.set(r.user_id, [...(by.get(r.user_id) || []), r]); return [...by].map(([, list]) => { const days = new Map(); for (const p of list) { const k = new Date(p.at).toDateString(); days.set(k, [...(days.get(k) || []), p]); } return [list[0].worker_name, String(days.size), hm([...days.values()].reduce((a, x) => a + workedHours(x), 0))]; }); }],
    almacen: ["Inventario valorado", ["Material", "Referencia", "Cantidad", "Precio", "Valor"], async () => (await list("sp_biz_records", { kind: "almacen" }, "title", true)).map((r) => [r.title, r.data.ref, String(r.data.qty ?? 0), euros(r.data.price_cents), euros((r.data.price_cents || 0) * num(r.data.qty))])],
    incidencias: ["Incidencias", ["Fecha", "Asunto", "Cliente", "Prioridad", "Estado"], async () => (await list("sp_posts", {}, "created_at", true)).filter((p) => inside(p.created_at)).map((p) => [fecha(p.created_at), p.title, p.client_name, p.priority, p.status])],
    historial: ["Historial de cambios de oficina", ["Fecha", "Quién", "Acción", "Dónde", "Detalle"], async () => (await list("sp_biz_audit", {}, "at")).filter((a) => inside(a.at)).map((a) => [new Date(a.at).toLocaleString("es-ES"), a.user_name, a.action, a.entity.replace("sp_biz_", "").replace("sp_", ""), a.detail])],
  };
  const [title, head, run] = REPORTS[type];
  const [rows] = useLoad(async () => (await run()).map((cells, i) => ({ id: i, cells })), [type, from, to]);
  const cells = (rows || []).map((r) => r.cells);
  const doc = () => ({ ...listDoc(title, head.map((t) => ({ t, w: 100 })), cells), meta: [["Periodo", `${fecha(from)} a ${fecha(to)}`], ["Registros", String(cells.length)]] });
  return <>
    <Header eyebrow="CONTROL" title="Informes" sub="Elige, revisa y descarga">
      <Btn icon={Download} onClick={() => csv(title, head, cells)}>CSV</Btn><Btn gold icon={Download} onClick={() => savePdf(app, doc()).catch((e) => app.toast(e.message))}>PDF</Btn></Header>
    <Panel><div className="chips">{Object.entries(REPORTS).map(([k, [t]]) => <button key={k} className={type === k ? "on" : ""} onClick={() => setType(k)}>{t}</button>)}</div><Range {...{ from, to, setFrom, setTo }} /></Panel>
    <Panel title={title}><Table key={type} rows={rows} cols={head.map((t, i) => ({ t, r: (r) => r.cells[i] }))} empty="Sin datos en ese periodo." /></Panel>
  </>;
}
