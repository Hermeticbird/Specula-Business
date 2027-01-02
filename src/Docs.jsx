// Presupuestos, albaranes, facturas y pedidos: misma estructura para clientes y proveedores.
import React, { useState } from "react";
import { Plus, Download, Mail, Trash2, Sparkles, Copy, CheckCircle2, ArrowLeft } from "lucide-react";
import { list, insert, update, remove, rpc, uid, euros, toCents, fromCents, num, fecha, hoy, addDays, ai, csv } from "./core.js";
import { savePdf } from "./pdf.js";
import { Header, Btn, Panel, Table, Tabs, Badge, Fields, FormModal, KV, useApp, useLoad, useRun } from "./ui.jsx";
import { Composer } from "./Mail.jsx";
import { OPERATIONS, EQUIPMENT, WORK_TYPES } from "./checklists.js";

export const KINDS = { factura: "Factura", albaran: "Albarán", pedido: "Pedido", presupuesto: "Presupuesto" };
export const qnum = (q) => "P-" + String(q.number).padStart(4, "0");
export const anum = (n) => (n.number ? "A-" + String(n.number).padStart(4, "0") : "A-pendiente");
export const lineTotal = (l) => Math.round(num(l.qty, 1) * (l.price_cents || 0) * (1 - (l.discount || 0) / 100));
export function totals(lines, vat) {
  const by = new Map();
  for (const l of lines) by.set(num(l.vat, num(vat, 21)), (by.get(num(l.vat, num(vat, 21))) || 0) + lineTotal(l));
  const base = [...by.values()].reduce((a, b) => a + b, 0), taxes = [...by].map(([r, b]) => [r, Math.round((b * r) / 100)]);
  const tax = taxes.reduce((a, [, t]) => a + t, 0);
  return { base, taxes, tax, total: base + tax, cost: lines.reduce((a, l) => a + Math.round(num(l.qty, 1) * (l.cost_cents || 0)), 0) };
}
const totalRows = (t) => [["Base imponible", euros(t.base)], ...t.taxes.map(([r, v]) => [`IVA ${r}%`, euros(v)]), ["TOTAL", euros(t.total), true]];
const partyLines = (p, label) => ({ label, lines: [p?.name, p?.tax_id && "CIF/NIF " + p.tax_id, p?.address, [p?.phone, p?.email].filter(Boolean).join(" · "), p?.contact && "At. " + p.contact] });

// Tabla de líneas para el PDF: solo las columnas que tienen datos. El coste nunca sale.
export function linesTable(lines, prices, hide = []) {
  const extras = [...new Set(lines.flatMap((l) => Object.keys(l.extra || {}).filter((k) => l.extra[k])))];
  const has = (k) => !hide.includes(k) && lines.some((l) => l[k]);
  const cols = [
    { t: "Descripción", w: 200, f: (l) => [l.description, has("brand") && l.brand].filter(Boolean).join(" · ") },
    has("operation") && { t: "Operación", w: 90, f: (l) => l.operation },
    ...extras.map((k) => ({ t: k, w: 60, f: (l) => l.extra?.[k] })),
    { t: "Cant.", w: 38, right: true, f: (l) => String(num(l.qty, 1)).replace(".", ",") },
    prices && { t: "Precio", w: 62, right: true, f: (l) => (l.price_cents == null ? "A valorar" : euros(l.price_cents)) },
    prices && has("discount") && { t: "Dto.", w: 36, right: true, f: (l) => (l.discount ? l.discount + "%" : "") },
    prices && { t: "Importe", w: 68, right: true, f: (l) => (l.price_cents == null ? "—" : euros(lineTotal(l))) },
  ].filter(Boolean);
  return { table: { cols, rows: lines.map((l) => cols.map((c) => c.f(l))) } };
}

export function quoteDoc(app, q) {
  const client = app.clients.find((c) => c.id === q.client_id) || { name: q.client_name };
  const prices = q.prices !== false;
  return { kind: "presupuesto", title: "Presupuesto", number: qnum(q), date: q.created_at, to: partyLines(client, "Cliente"),
    meta: [["Trabajo", q.work_type], ["Validez", app.settings.quote_days ? app.settings.quote_days + " días" : "30 días"], ["Preparado por", q.author_name]],
    blocks: [linesTable(q.lines, prices, app.settings.hide_cols), prices && { totals: totalRows(totals(q.lines, q.vat)) }, q.notes && { h: "Notas" }, q.notes && { p: q.notes }],
    terms: app.prefs.quote_terms || undefined, sign: [["Por la empresa", app.brand?.company_name || app.org.name], ["Aceptado por el cliente", ""]] };
}
export function deliveryDoc(app, n) {
  const client = app.clients.find((c) => c.id === n.client_id), site = app.installations.find((i) => i.id === n.installation_id);
  return { kind: "albaran", title: "Albarán", number: anum(n), date: n.created_at, to: partyLines(client, "Cliente"),
    meta: [["Instalación", site?.name], ["Dirección", site?.address], ["Técnico", n.author_name]],
    blocks: [n.lines.length && { table: { cols: [{ t: "Descripción", w: 420 }, { t: "Unidades", w: 80, right: true }], rows: n.lines.map((l) => [l.description, String(l.qty)]) } },
      n.work_done && { h: "Trabajos realizados" }, n.work_done && { p: n.work_done }, { p: n.conforme ? `El cliente da su conformidad (${n.received_by || ""}).` : "Sin conformidad del cliente registrada.", muted: true }],
    sign: [["Técnico", n.author_name], ["Recibí conforme", n.received_by, n.client_signature]] };
}
export function bizDoc(app, d) {
  const party = d.side === "venta" ? app.clients.find((c) => c.id === d.client_id) : app.suppliers.find((c) => c.id === d.supplier_id);
  const snap = d.snapshot?.party;
  const site = app.installations.find((i) => i.id === d.installation_id);
  const venta = d.side === "venta";
  return { kind: d.kind, title: d.rectifies ? "Factura rectificativa" : KINDS[d.kind] + (venta ? "" : " de proveedor"), number: d.number || "BORRADOR", date: d.doc_date,
    to: partyLines(snap || party, venta ? "Cliente" : "Proveedor"),
    meta: [["Vencimiento", d.due_on && fecha(d.due_on)], ["Instalación", site?.name], ["Forma de pago", venta && d.kind === "factura" && app.settings.payment_terms], ["IBAN", venta && d.kind === "factura" && app.settings.iban]],
    blocks: [linesTable(d.lines, true, app.settings.hide_cols), { totals: totalRows(totals(d.lines, d.vat)) }, d.notes && { h: "Notas" }, d.notes && { p: d.notes },
      d.status === "borrador" && d.kind === "factura" && venta && { p: "BORRADOR SIN VALIDEZ: la factura todavía no está emitida.", muted: true }] };
}

// ---------- Líneas editables ----------
export function LineEditor({ lines, setLines, vat, prices = true, cost = true, invoice = false, locked = false }) {
  const app = useApp();
  const [busy, run] = useRun(), [idea, setIdea] = useState("");
  const catalog = app.catalog.filter((c) => c.active);
  const names = [...new Set([...catalog.filter((c) => ["equipo", "mano_obra", "nomenclatura"].includes(c.kind)).map((c) => c.name), ...EQUIPMENT.map((e) => e[0]), ...app.equipment.map((e) => e.name)])];
  const ops = [...new Set([...catalog.filter((c) => c.kind === "operacion").map((c) => c.name), ...OPERATIONS])];
  const custom = app.settings.columns || [];
  const set = (i, patch) => setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const describe = (i, text) => {
    const c = catalog.find((x) => x.name === text && ["equipo", "mano_obra"].includes(x.kind));
    set(i, c ? { description: text, catalog_id: c.id, brand: c.brand || "", price_cents: c.price_cents, cost_cents: c.cost_cents } : { description: text, catalog_id: undefined });
  };
  const money = (i, key, label) => <input aria-label={`${label} línea ${i + 1}`} inputMode="decimal" disabled={locked} defaultValue={fromCents(lines[i][key])} key={`${key}-${lines[i].key || i}-${lines[i].catalog_id}`} onChange={(e) => set(i, { [key]: toCents(e.target.value) })} />;
  const t = totals(lines, vat);
  return (
    <div className="lines">
      <datalist id="dl-desc">{names.map((n) => <option key={n} value={n} />)}</datalist>
      <datalist id="dl-op">{ops.map((n) => <option key={n} value={n} />)}</datalist>
      {lines.map((l, i) => (
        <div className="line" key={l.key || i}>
          <label className="w4">Descripción<input list="dl-desc" aria-label={`Descripción línea ${i + 1}`} disabled={locked} value={l.description || ""} onChange={(e) => describe(i, e.target.value)} /></label>
          <label className="w2">Operación<input list="dl-op" disabled={locked} value={l.operation || ""} onChange={(e) => set(i, { operation: e.target.value })} /></label>
          <label>Marca<input disabled={locked} value={l.brand || ""} onChange={(e) => set(i, { brand: e.target.value })} /></label>
          {custom.map((c) => <label key={c.name}>{c.name}<input list={"dl-x-" + c.name} disabled={locked} value={l.extra?.[c.name] || ""} onChange={(e) => set(i, { extra: { ...l.extra, [c.name]: e.target.value } })} />
            <datalist id={"dl-x-" + c.name}>{(c.options || []).map((o) => <option key={o} value={o} />)}</datalist></label>)}
          <label>Cantidad<input inputMode="decimal" disabled={locked} value={l.qty ?? 1} onChange={(e) => set(i, { qty: e.target.value })} /></label>
          {prices && cost && <label>Coste €{money(i, "cost_cents", "Coste")}</label>}
          {prices && <label>Precio €{money(i, "price_cents", "Precio")}</label>}
          {prices && <label>Dto. %<input inputMode="decimal" disabled={locked} value={l.discount || ""} onChange={(e) => set(i, { discount: num(e.target.value) })} /></label>}
          {prices && invoice && <label>IVA %<select disabled={locked} value={l.vat ?? vat} onChange={(e) => set(i, { vat: Number(e.target.value) })}>{[...new Set([21, 10, 4, 0, Number(vat), num(l.vat, num(vat))])].map((r) => <option key={r} value={r}>{r}</option>)}</select></label>}
          {prices && <span className="line-total">{euros(lineTotal(l))}</span>}
          {!locked && <span className="line-actions"><button type="button" aria-label="Duplicar línea" onClick={() => setLines([...lines.slice(0, i + 1), { ...l, key: uid() }, ...lines.slice(i + 1)])}><Copy size={14} /></button>
            <button type="button" aria-label="Quitar línea" onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 size={14} /></button></span>}
        </div>))}
      {!locked && <>
        <div className="actions"><Btn icon={Plus} onClick={() => setLines([...lines, { key: uid(), description: "", qty: 1 }])}>Añadir línea</Btn></div>
        <div className="ai-row"><input aria-label="Describe el trabajo para la IA" placeholder="Describe el trabajo y la IA propone las líneas (sin precios)…" value={idea} onChange={(e) => setIdea(e.target.value)} />
          <Btn icon={Sparkles} disabled={busy || !idea.trim()} onClick={() => run(async () => {
            const text = await ai("lineas", idea);
            const found = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1));
            setLines([...lines.filter((l) => l.description), ...found.slice(0, 40).map((l) => ({ key: uid(), description: String(l.description || ""), operation: String(l.operation || ""), qty: num(l.qty, 1) }))]);
            setIdea("");
          }, "Líneas propuestas. Revísalas y pon los precios.")}>Proponer</Btn></div>
      </>}
      {prices && <div className="sum">{cost && t.cost > 0 && <span>Coste {euros(t.cost)} · Margen {euros(t.base - t.cost)}</span>}<span>Base {euros(t.base)}</span><span>IVA {euros(t.tax)}</span><b>Total {euros(t.total)}</b></div>}
    </div>
  );
}
const cleanLines = (lines) => lines.filter((l) => String(l.description || "").trim()).map(({ key, ...l }) => ({ ...l, qty: num(l.qty, 1) || 1 }));
const clientOptions = (app) => app.clients.map((c) => [c.id, `${c.code ? c.code + " · " : ""}${c.name}`]);

// ---------- Presupuestos ----------
const QSTATE = [["borrador", "Borrador"], ["enviado", "Enviado"], ["aceptado", "Aceptado"], ["parcial", "Aceptado en parte"], ["rechazado", "Rechazado"]];
export const useQuotes = () => useLoad(() => rpc("sp_quote_list"));

export function QuoteTable({ quotes }) {
  const app = useApp();
  return <Table rows={quotes} onRow={(q) => app.go("quotes", q.id)} empty="No hay presupuestos." cols={[
    { t: "Número", r: qnum }, { t: "Fecha", r: (q) => fecha(q.created_at), v: (q) => q.created_at }, { t: "Cliente", r: (q) => q.client_name }, { t: "Trabajo", r: (q) => q.work_type },
    { t: "Estado", r: (q) => <Badge s={q.status} />, v: (q) => q.status }, { t: "Total", right: true, r: (q) => euros(totals(q.lines, q.vat).total), v: (q) => totals(q.lines, q.vat).total }]} />;
}

export function QuotePage({ id, tab }) {
  const app = useApp();
  const [quotes, again] = useQuotes();
  if (!quotes) return <p className="empty">Cargando…</p>;
  if (id) {
    const q = quotes.find((x) => x.id === id);
    return <QuoteEditor key={q?.id || "new"} quote={id === "new" ? null : q} clientId={tab} onSaved={again} missing={id !== "new" && !q} />;
  }
  return <>
    <Header eyebrow="GESTIÓN" title="Presupuestos" sub="Los mismos que ven tus técnicos en Comercial"><Btn gold icon={Plus} onClick={() => app.go("quotes", "new")}>Nuevo presupuesto</Btn></Header>
    <Panel><QuoteTable quotes={quotes} /></Panel>
  </>;
}

function QuoteEditor({ quote, clientId, onSaved, missing }) {
  const app = useApp();
  const [newId] = useState(uid);
  const [head, setHead] = useState({ client_id: quote?.client_id || clientId || "", client_name: quote?.client_id ? "" : quote?.client_name || "", work_type: quote?.work_type || "Instalación", notes: quote?.notes || "" });
  const [lines, setLines] = useState(() => quote?.lines?.map((l) => ({ ...l, key: uid() })) || [{ key: uid(), description: "", qty: 1 }]);
  const [mail, setMail] = useState(false), [busy, run] = useRun();
  if (missing) return <p className="empty">Presupuesto no encontrado.</p>;
  const locked = quote && ["aceptado", "parcial"].includes(quote.status);
  const vat = quote?.vat ?? app.prefs.vat ?? 21;
  const client = app.clients.find((c) => c.id === (quote?.client_id || head.client_id));
  const presets = app.templates.filter((t) => t.kind === "presupuesto");
  const save = () => run(async () => {
    const out = cleanLines(lines);
    await rpc("sp_quote_save", { p_id: quote?.id || newId, p_client_id: head.client_id || null, p_client_name: head.client_name, p_work_type: head.work_type, p_lines: out, p_notes: head.notes || null });
    onSaved(); app.go("quotes", quote?.id || newId);
  }, "Presupuesto guardado.");
  const toDoc = (kind) => run(async () => {
    const nid = uid();
    await insert("sp_biz_docs", { id: nid, side: "venta", kind: "factura", client_id: quote.client_id, quote_id: quote.id, vat: quote.vat, lines: quote.lines, due_on: addDays(hoy(), num(app.settings.due_days, 30)) });
    app.go(kind, nid);
  }, "Factura en borrador creada.");
  const toJob = () => run(async () => {
    await insert("sp_work_orders", { id: uid(), client_id: quote.client_id, category: "mantenimiento", work_type: quote.work_type, notes: "Según presupuesto " + qnum(quote), scheduled_on: hoy() });
    app.go("jobs");
  }, "Trabajo creado. Asígnale técnico y fecha.");
  return <>
    <Header eyebrow="PRESUPUESTO" title={quote ? qnum(quote) : "Nuevo presupuesto"} sub={client?.name || quote?.client_name}>
      <Btn icon={ArrowLeft} onClick={() => history.back()}>Volver</Btn>
      {quote && <><Btn icon={Download} disabled={busy} onClick={() => run(() => savePdf(app, quoteDoc(app, quote)))}>PDF</Btn><Btn icon={Mail} onClick={() => setMail(true)}>Enviar</Btn></>}
      {client && <Btn onClick={() => app.go("clients", client.id)}>Ver cliente</Btn>}
    </Header>
    {quote && <Panel title="Estado">
      <div className="chips">{QSTATE.map(([k, t]) => <button key={k} className={quote.status === k ? "on" : ""} disabled={busy} onClick={() => run(async () => { await rpc("sp_quote_status", { p_id: quote.id, p_status: k }); onSaved(); })}>{t}</button>)}</div>
      {locked && <div className="actions"><Btn gold disabled={busy || !quote.client_id} onClick={toJob}>Crear trabajo</Btn><Btn gold disabled={busy || !quote.client_id} onClick={() => toDoc("invoices")}>Facturar</Btn></div>}
    </Panel>}
    <Panel title="Datos">
      <Fields value={head} onChange={setHead} fields={[
        { k: "client_id", label: "Cliente", type: "select", options: clientOptions(app) },
        !head.client_id && { k: "client_name", label: "…o nombre de un cliente sin ficha" },
        { k: "work_type", label: "Tipo de trabajo", list: WORK_TYPES },
        { k: "notes", label: "Notas", type: "textarea", improve: true }]} />
    </Panel>
    <Panel title="Líneas" actions={!locked && <>
      {presets.length > 0 && <select aria-label="Cargar plantilla" value="" onChange={(e) => { const p = presets.find((x) => x.id === e.target.value); if (p) setLines([...lines.filter((l) => l.description), ...p.data.lines.map((l) => ({ ...l, key: uid() }))]); }}>
        <option value="">Cargar plantilla…</option>{presets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
      <Btn small disabled={busy} onClick={() => { const name = prompt("Nombre de la plantilla"); if (name?.trim()) run(async () => { await insert("sp_biz_templates", { id: uid(), kind: "presupuesto", name: name.trim(), data: { lines: cleanLines(lines) } }); await app.reload("templates"); }, "Plantilla guardada en SpeculaLabs."); }}>Guardar como plantilla</Btn>
    </>}>
      {locked && <p className="hint">Está aceptado: las líneas quedan como referencia. Para cambiarlas, crea otro presupuesto.</p>}
      <LineEditor lines={lines} setLines={setLines} vat={vat} locked={locked} />
      {!locked && <div className="actions end"><Btn gold disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar presupuesto"}</Btn></div>}
    </Panel>
    {mail && <Composer onClose={() => setMail(false)} target={{ to: client?.email, subject: `Presupuesto ${qnum(quote)}`, doc: quoteDoc(app, quote), client_id: quote.client_id, ref_kind: "presupuesto", ref_id: quote.id }} />}
  </>;
}

// ---------- Albaranes de cliente y de proveedor ----------
export function NoteTable({ notes }) {
  const app = useApp();
  return <Table rows={notes} empty="No hay albaranes." cols={[
    { t: "Número", r: anum }, { t: "Fecha", r: (n) => fecha(n.created_at), v: (n) => n.created_at }, { t: "Cliente", r: (n) => app.clients.find((c) => c.id === n.client_id)?.name },
    { t: "Trabajo", r: (n) => n.work_done?.slice(0, 60) }, { t: "Firmado", r: (n) => (n.client_signature || n.conforme ? "Sí" : "No") },
    { t: "", stop: true, r: (n) => <span className="row-actions"><Btn small icon={Download} onClick={() => savePdf(app, deliveryDoc(app, n)).catch((e) => app.toast(e.message))}>PDF</Btn><SendNote note={n} /></span> }]} />;
}
function SendNote({ note }) {
  const app = useApp(), [open, setOpen] = useState(false), client = app.clients.find((c) => c.id === note.client_id);
  return <><Btn small icon={Mail} onClick={() => setOpen(true)}>Enviar</Btn>
    {open && <Composer onClose={() => setOpen(false)} target={{ to: client?.email, subject: `Albarán ${anum(note)}`, doc: deliveryDoc(app, note), client_id: note.client_id, ref_kind: "albaran", ref_id: note.id }} />}</>;
}

export function DeliveryPage() {
  const app = useApp();
  const [side, setSide] = useState("venta");
  const [notes, again] = useLoad(() => list("sp_delivery_notes"));
  const [form, setForm] = useState(false), [picked, setPicked] = useState([]), [busy, run] = useRun();
  const [invoiced] = useLoad(async () => new Set((await list("sp_biz_docs", { side: "venta", kind: "factura" })).filter((d) => d.status !== "anulada").flatMap((d) => d.delivery_ids)));
  const open = (notes || []).filter((n) => !invoiced?.has?.(n.id));
  const invoice = () => run(async () => {
    const chosen = open.filter((n) => picked.includes(n.id));
    const client = chosen[0].client_id;
    if (chosen.some((n) => n.client_id !== client)) throw new Error("Todos los albaranes deben ser del mismo cliente.");
    const lines = chosen.flatMap((n) => [...n.lines.map((l) => ({ description: `${l.description} (${anum(n)})`, qty: l.qty, price_cents: app.catalog.find((c) => c.name === l.description)?.price_cents ?? 0 })),
      ...(n.work_done ? [{ description: `${n.work_done.slice(0, 250)} (${anum(n)})`, qty: 1, price_cents: 0 }] : [])]);
    const id = uid();
    await insert("sp_biz_docs", { id, side: "venta", kind: "factura", client_id: client, delivery_ids: picked, lines, vat: app.prefs.vat ?? 21, due_on: addDays(hoy(), num(app.settings.due_days, 30)) });
    app.go("invoices", id);
  }, "Factura en borrador. Revisa los precios antes de emitirla.");
  return <>
    <Header eyebrow="GESTIÓN" title="Albaranes" sub="Los de tus técnicos y los de tus proveedores">{side === "venta" && <Btn gold icon={Plus} onClick={() => setForm(true)}>Nuevo albarán</Btn>}</Header>
    <Tabs value={side} onChange={setSide} tabs={[["venta", "A clientes"], ["compra", "De proveedores"]]} />
    {side === "compra" ? <DocList kind="albaran" side="compra" /> : <>
      <Panel title="Todos"><NoteTable notes={notes} /></Panel>
      {open.length > 0 && <Panel title="Pendientes de facturar" actions={<Btn gold disabled={!picked.length || busy} onClick={invoice}>Facturar seleccionados ({picked.length})</Btn>}>
        <div className="checks">{open.map((n) => <label key={n.id}><input type="checkbox" checked={picked.includes(n.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, n.id] : picked.filter((x) => x !== n.id))} />{anum(n)} · {app.clients.find((c) => c.id === n.client_id)?.name} · {fecha(n.created_at)}</label>)}</div>
      </Panel>}
    </>}
    {form && <DeliveryForm onClose={() => setForm(false)} onSaved={again} />}
  </>;
}
export function DeliveryForm({ onClose, onSaved, initial = {} }) {
  const app = useApp();
  const [lines, setLines] = useState([{ key: uid(), description: "", qty: 1 }]);
  return (
    <FormModal title="Nuevo albarán" onClose={onClose} initial={initial}
      fields={(v) => [{ k: "client_id", label: "Cliente", type: "select", required: true, options: clientOptions(app) },
        { k: "installation_id", label: "Instalación", type: "select", options: app.installations.filter((i) => i.client_id === v.client_id).map((i) => [i.id, i.name]) },
        { k: "work_done", label: "Trabajos realizados", type: "textarea", improve: true }, { k: "received_by", label: "Recibe (nombre)" }]}
      onSave={async (v) => {
        await insert("sp_delivery_notes", { id: uid(), client_id: v.client_id, installation_id: v.installation_id || null, order_id: v.order_id || null,
          work_done: v.work_done || null, received_by: v.received_by || null, lines: cleanLines(lines).map((l) => ({ description: l.description, qty: l.qty })) });
        onSaved?.();
      }}>
      <h3>Material entregado</h3>
      <LineEditor lines={lines} setLines={setLines} vat={21} prices={false} />
    </FormModal>
  );
}

// ---------- Facturas, pedidos y documentos de proveedor ----------
export function DocTable({ docs }) {
  const app = useApp();
  const party = (d) => (d.side === "venta" ? app.clients.find((c) => c.id === d.client_id) : app.suppliers.find((c) => c.id === d.supplier_id))?.name;
  return <Table rows={docs} onRow={(d) => app.go(d.kind === "pedido" ? "orders" : "invoices", d.id)} empty="No hay documentos." cols={[
    { t: "Número", r: (d) => d.number || "Borrador" }, { t: "Tipo", r: (d) => KINDS[d.kind] }, { t: "Fecha", r: (d) => fecha(d.doc_date), v: (d) => d.doc_date }, { t: "Cliente / proveedor", r: party },
    { t: "Vence", r: (d) => fecha(d.due_on), v: (d) => d.due_on }, { t: "Estado", r: (d) => <Badge s={overdue(d) ? "vencida" : d.status} />, v: (d) => d.status },
    { t: "Total", right: true, r: (d) => euros(d.total_cents), v: (d) => d.total_cents }]} />;
}
export const overdue = (d) => d.kind === "factura" && d.due_on && d.due_on < hoy() && !["borrador", "pagada", "anulada"].includes(d.status);

function DocList({ kind, side }) {
  const app = useApp();
  const [docs] = useLoad(() => list("sp_biz_docs", { side, kind }, "doc_date"), [side, kind]);
  return <Panel title={side === "venta" ? "A clientes" : "De proveedores"} actions={<>
    <Btn small onClick={() => csv(`${kind}-${side}`, ["Número", "Fecha", "Base", "IVA", "Total", "Estado"], (docs || []).map((d) => [d.number, d.doc_date, d.base_cents / 100, d.tax_cents / 100, d.total_cents / 100, d.status]))}>Exportar CSV</Btn>
    <Btn small gold icon={Plus} onClick={() => app.go(kind === "pedido" ? "orders" : "invoices", "new", `${side}.${kind}`)}>Nuevo</Btn></>}><DocTable docs={docs} /></Panel>;
}

export function DocPage({ id, tab, kind }) {
  const app = useApp();
  const [side, setSide] = useState(kind === "pedido" ? "compra" : "venta"), [type, setType] = useState("factura");
  if (id) return <DocEditor id={id} tab={tab} />;
  return <>
    <Header eyebrow="GESTIÓN" title={kind === "pedido" ? "Pedidos" : "Facturación"} sub={kind === "pedido" ? "Pedidos a proveedores" : "Emitidas y recibidas, por separado"} />
    {kind === "factura" && <Tabs value={side} onChange={setSide} tabs={[["venta", "Facturas emitidas"], ["compra", "De proveedores"]]} />}
    {kind === "factura" && side === "compra" && <div className="chips">{[["factura", "Facturas"], ["presupuesto", "Presupuestos"]].map(([k, t]) => <button key={k} className={type === k ? "on" : ""} onClick={() => setType(k)}>{t}</button>)}</div>}
    <DocList kind={kind === "pedido" ? "pedido" : side === "venta" ? "factura" : type} side={side} />
    <p className="hint">{kind === "factura" && "Aviso: estas facturas no cumplen todavía VeriFactu ni son factura electrónica. Consulta con tu asesoría antes de usarlas como sistema oficial."}</p>
  </>;
}

// id: identificador o "new"; tab: "venta.factura.idCliente" al crear.
function DocEditor({ id, tab }) {
  const app = useApp();
  const [docs, again] = useLoad(() => (id === "new" ? Promise.resolve([]) : list("sp_biz_docs", { id })), [id]);
  if (!docs) return <p className="empty">Cargando…</p>;
  if (id !== "new" && !docs.length) return <p className="empty">Documento no encontrado.</p>;
  const [side, kind, party] = (tab || "venta.factura").split(".");
  const start = docs[0] || { side, kind, client_id: side === "venta" ? party : null, supplier_id: side === "compra" ? party : null, doc_date: hoy(),
    due_on: addDays(hoy(), num(app.settings.due_days, 30)), vat: app.prefs.vat ?? 21, status: "borrador", lines: [] };
  return <DocForm key={start.id + start.status + start.updated_at} doc={start} isNew={id === "new"} reload={again} />;
}

function DocForm({ doc, isNew, reload }) {
  const app = useApp();
  const venta = doc.side === "venta", invoice = doc.kind === "factura";
  const locked = Boolean(venta && invoice && doc.issued_at);
  const [newId] = useState(uid);
  const [v, setV] = useState({ party: (venta ? doc.client_id : doc.supplier_id) || "", number: doc.number || "", doc_date: doc.doc_date, due_on: doc.due_on || "", installation_id: doc.installation_id || "", notes: doc.notes || "", vat: doc.vat });
  const [lines, setLines] = useState(() => (doc.lines.length ? doc.lines : [{ description: "", qty: 1 }]).map((l) => ({ ...l, key: uid() })));
  const [mail, setMail] = useState(false), [pay, setPay] = useState(false), [busy, run] = useRun();
  const [payments, againPay] = useLoad(() => (doc.id ? list("sp_biz_payments", { doc_id: doc.id }, "paid_on", true) : Promise.resolve([])), [doc.id]);
  const party = (venta ? app.clients : app.suppliers).find((p) => p.id === v.party);
  const route = doc.kind === "pedido" ? "orders" : "invoices";
  const id = doc.id || newId;
  const row = () => {
    if (!v.party) throw new Error(venta ? "Elige el cliente." : "Elige el proveedor.");
    const common = { notes: v.notes || null, due_on: v.due_on || null, installation_id: v.installation_id || null };
    if (locked) return common;
    return { ...common, [venta ? "client_id" : "supplier_id"]: v.party, doc_date: v.doc_date || hoy(), vat: num(v.vat, 21), lines: cleanLines(lines), ...(venta && invoice ? {} : { number: v.number || null }) };
  };
  const persist = async () => {
    if (isNew) await insert("sp_biz_docs", { id, side: doc.side, kind: doc.kind, ...(venta && invoice ? {} : { status: invoice ? "pendiente" : "borrador" }), ...row() });
    else await update("sp_biz_docs", id, row());
  };
  const after = () => (isNew ? app.go(route, id) : reload());
  const save = () => run(async () => { await persist(); after(); }, "Guardado.");
  const issue = () => {
    if (!confirm("Al emitir se le pone número y ya no se podrán cambiar las líneas. ¿Emitir?")) return;
    run(async () => {
      await persist();
      await rpc("sp_biz_issue", { p_id: id, p_snapshot: { party: { name: party.name, tax_id: party.tax_id, address: party.address, email: party.email, phone: party.phone },
        issuer: { name: app.brand?.company_name || app.org.name, tax_id: app.org.tax_id, address: app.brand?.address } } });
      after();
    }, "Factura emitida.");
  };
  const rectify = () => run(async () => {
    const nid = uid();
    await insert("sp_biz_docs", { id: nid, side: "venta", kind: "factura", client_id: doc.client_id, rectifies: doc.id, vat: doc.vat, installation_id: doc.installation_id,
      notes: `Rectifica la factura ${doc.number}.`, lines: doc.lines.map((l) => ({ ...l, qty: -num(l.qty, 1) })) });
    app.go("invoices", nid);
  }, "Rectificativa en borrador. Ajusta las cantidades y emítela.");
  const status = (s) => run(async () => { await update("sp_biz_docs", doc.id, { status: s }); reload(); }, "Estado cambiado.");
  const pending = (doc.total_cents || 0) - (doc.paid_cents || 0);
  const states = !invoice ? [["borrador", "Borrador"], ["enviado", "Enviado"], ["aceptado", "Aceptado"], ["recibido", "Recibido"], ["anulada", "Anulado"]] : [];
  return <>
    <Header eyebrow={`${KINDS[doc.kind].toUpperCase()} ${venta ? "DE VENTA" : "DE PROVEEDOR"}`} title={isNew ? "Nuevo documento" : doc.number || "Borrador"} sub={party?.name}>
      <Btn icon={ArrowLeft} onClick={() => history.back()}>Volver</Btn>
      {!isNew && <><Btn icon={Download} disabled={busy} onClick={() => run(() => savePdf(app, bizDoc(app, doc)))}>PDF</Btn><Btn icon={Mail} onClick={() => setMail(true)}>Enviar</Btn></>}
      {party && <Btn onClick={() => app.go(venta ? "clients" : "suppliers", party.id)}>Ver ficha</Btn>}
    </Header>
    {!isNew && <Panel title="Situación" actions={<Badge s={overdue(doc) ? "vencida" : doc.status} />}>
      <KV items={[["Total", euros(doc.total_cents)], ["Cobrado / pagado", invoice ? euros(doc.paid_cents) : undefined], ["Pendiente", invoice ? euros(pending) : undefined]]} />
      <div className="actions">
        {venta && invoice && !doc.issued_at && <Btn gold icon={CheckCircle2} disabled={busy} onClick={issue}>Emitir factura</Btn>}
        {invoice && doc.status !== "borrador" && doc.status !== "anulada" && pending !== 0 && <Btn gold onClick={() => setPay(true)}>{venta ? "Registrar cobro" : "Registrar pago"}</Btn>}
        {locked && !doc.rectifies && <Btn disabled={busy} onClick={rectify}>Crear rectificativa</Btn>}
        {doc.status === "borrador" && <Btn danger disabled={busy} onClick={() => confirm("¿Borrar este borrador?") && run(async () => { await remove("sp_biz_docs", doc.id); app.go(route); }, "Borrado.")}>Borrar</Btn>}
      </div>
      {states.length > 0 && <div className="chips">{states.map(([k, t]) => <button key={k} className={doc.status === k ? "on" : ""} onClick={() => status(k)}>{t}</button>)}</div>}
      {payments?.length > 0 && <Table rows={payments} search={false} cols={[{ t: "Fecha", r: (p) => fecha(p.paid_on) }, { t: "Forma", r: (p) => p.method }, { t: "Nota", r: (p) => p.note }, { t: "Importe", right: true, r: (p) => euros(p.cents) },
        { t: "", r: (p) => <Btn small danger onClick={() => confirm("¿Anular este apunte?") && run(async () => { await remove("sp_biz_payments", p.id); againPay(); reload(); })}>Anular</Btn> }]} />}
    </Panel>}
    <Panel title="Datos">
      {locked && <p className="hint">Emitida el {fecha(doc.issued_at)}. Para corregirla, crea una rectificativa.</p>}
      <Fields value={v} onChange={setV} fields={[
        !locked && { k: "party", label: venta ? "Cliente" : "Proveedor", type: "select", options: venta ? clientOptions(app) : app.suppliers.map((s) => [s.id, s.name]) },
        !(venta && invoice) && { k: "number", label: venta ? "Número" : "Número del proveedor" },
        !locked && { k: "doc_date", label: "Fecha", type: "date" },
        invoice && { k: "due_on", label: "Vencimiento", type: "date" },
        venta && { k: "installation_id", label: "Instalación", type: "select", options: app.installations.filter((i) => i.client_id === v.party).map((i) => [i.id, i.name]) },
        !locked && { k: "vat", label: "IVA general %", type: "number" },
        { k: "notes", label: "Notas", type: "textarea", improve: true }]} />
    </Panel>
    <Panel title="Líneas">
      <LineEditor lines={lines} setLines={setLines} vat={num(v.vat, 21)} invoice locked={locked} />
      <div className="actions end"><Btn gold disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar"}</Btn></div>
    </Panel>
    {pay && <FormModal title={venta ? "Registrar cobro" : "Registrar pago"} onClose={() => setPay(false)} initial={{ paid_on: hoy(), amount: fromCents(pending), method: "Transferencia" }}
      fields={[{ k: "amount", label: "Importe €", required: true }, { k: "paid_on", label: "Fecha", type: "date", required: true }, { k: "method", label: "Forma", list: ["Transferencia", "Efectivo", "Tarjeta", "Domiciliación", "Bizum", "Pagaré", "Anticipo"] }, { k: "note", label: "Nota" }]}
      onSave={async (x) => { const cents = toCents(x.amount); if (!cents) throw new Error("Importe no válido."); await insert("sp_biz_payments", { id: uid(), doc_id: doc.id, cents, paid_on: x.paid_on, method: x.method || null, note: x.note || null }); againPay(); reload(); }} />}
    {mail && <Composer onClose={() => setMail(false)} target={{ to: party?.email, subject: `${KINDS[doc.kind]} ${doc.number || ""}`, doc: bizDoc(app, doc), [venta ? "client_id" : "supplier_id"]: v.party, ref_kind: doc.kind, ref_id: doc.id }} />}
  </>;
}
