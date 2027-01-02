// SpeculaLabs: cada empresa adapta el sistema a su forma de trabajar.
import React, { useState } from "react";
import { Plus, Sparkles, Eye, Trash2, Upload, Download, Copy } from "lucide-react";
import { list, insert, update, remove, upsert, rpc, uid, euros, toCents, fromCents, upload, checkFile, ext, ai, download, FILE_TYPES } from "./core.js";
import { buildPdf } from "./pdf.js";
import { Header, Btn, Panel, Table, Tabs, FormModal, Modal, Fields, useApp, useLoad, useRun } from "./ui.jsx";
import { LineEditor } from "./Docs.jsx";
import { OPERATIONS, ACTIONS, EQUIPMENT, checksFor } from "./checklists.js";

const TABS = [["palabras", "Operaciones y nombres"], ["tarifa", "Tarifa de precios"], ["equipos", "Equipos nuevos"], ["presupuestos", "Plantillas de presupuesto"], ["columnas", "Columnas"], ["documentos", "Plantillas de documentos"]];

export function Labs({ id }) {
  const app = useApp();
  const tab = id || "palabras";
  return <>
    <Header eyebrow="SPECULALABS" title="Tu sistema, a tu manera" sub="Todo lo que cambies aquí se usa en Business y en la app de tus técnicos" />
    <Tabs tabs={TABS} value={tab} onChange={(t) => app.go("labs", t)} />
    {tab === "palabras" && <Words />}{tab === "tarifa" && <Tariff />}{tab === "equipos" && <Equipment />}
    {tab === "presupuestos" && <Presets />}{tab === "columnas" && <Columns />}{tab === "documentos" && <Templates />}
  </>;
}

async function saveItem(app, row) {
  await rpc("sp_biz_catalog_save", { p: { brand: null, model: null, reference: null, price_cents: null, cost_cents: null, active: true, ...row, id: row.id || uid() } });
  await app.reload("catalog");
}

const WORDS = [["operacion", "Operaciones", "Lo que se hace a un equipo (presupuestos y trabajos)", OPERATIONS], ["accion", "Acciones correctoras", "Las que elige el técnico en cada equipo", ["Revisión mantenedora", ...ACTIONS]], ["nomenclatura", "Nombres de equipos y partes", "Cómo llamas tú a las cosas", EQUIPMENT.map((e) => e[0])]];
function Words() {
  const app = useApp(), [, run] = useRun(), [text, setText] = useState({});
  return <>{WORDS.map(([kind, title, help, ours]) => {
    const own = app.catalog.filter((c) => c.kind === kind);
    const add = (name) => run(async () => { if (!name?.trim()) return; if (own.some((c) => c.name.toLowerCase() === name.trim().toLowerCase())) throw new Error("Ya lo tienes."); await saveItem(app, { kind, name }); setText((t) => ({ ...t, [kind]: "" })); }, "Añadido.");
    return <Panel key={kind} title={title}>
      <p className="hint">{help}</p>
      <div className="chips">{own.map((c) => <button key={c.id} className={c.active ? "on" : ""} title={c.active ? "Pulsa para desactivar" : "Pulsa para activar"} onClick={() => run(() => saveItem(app, { ...c, active: !c.active }))}>{c.name}</button>)}{!own.length && <span className="hint">Aún no has añadido las tuyas.</span>}</div>
      <form className="ai-row" onSubmit={(e) => { e.preventDefault(); add(text[kind]); }}><input aria-label={"Crear en " + title} list={"ours-" + kind} placeholder="Escribe la tuya o elige una de las nuestras" value={text[kind] || ""} onChange={(e) => setText({ ...text, [kind]: e.target.value })} />
        <datalist id={"ours-" + kind}>{ours.map((o) => <option key={o} value={o} />)}</datalist><button className="btn gold"><Plus size={16} />Añadir</button></form>
      <details><summary>Ver las que ya trae Specula</summary><p className="hint">{ours.join(" · ")}</p></details>
    </Panel>;
  })}</>;
}

function Tariff() {
  const app = useApp(), [form, setForm] = useState(null);
  const rows = app.catalog.filter((c) => ["equipo", "mano_obra"].includes(c.kind));
  return <Panel title="Tarifa" actions={<Btn small gold icon={Plus} onClick={() => setForm({ kind: "equipo", active: true })}>Nuevo concepto</Btn>}>
    <p className="hint">Al elegir un concepto en un presupuesto se rellenan su precio y su coste. El coste nunca sale en los documentos ni lo ven los técnicos.</p>
    <Table rows={rows} onRow={(c) => setForm({ ...c, price: fromCents(c.price_cents), cost: fromCents(c.cost_cents) })} cols={[{ t: "Concepto", r: (c) => c.name }, { t: "Tipo", r: (c) => (c.kind === "equipo" ? "Equipo / material" : "Mano de obra") }, { t: "Marca", r: (c) => c.brand }, { t: "Coste", right: true, r: (c) => (c.cost_cents == null ? "" : euros(c.cost_cents)), v: (c) => c.cost_cents }, { t: "Precio", right: true, r: (c) => (c.price_cents == null ? "A valorar" : euros(c.price_cents)), v: (c) => c.price_cents }, { t: "Activo", r: (c) => (c.active ? "Sí" : "No") }]} />
    {form && <FormModal title="Concepto" onClose={() => setForm(null)} initial={form}
      fields={[{ k: "kind", label: "Tipo", type: "select", required: true, options: [["equipo", "Equipo / material"], ["mano_obra", "Mano de obra"]] }, { k: "name", label: "Descripción de la tarea o equipo", required: true, wide: true }, { k: "brand", label: "Marca" }, { k: "model", label: "Modelo" }, { k: "reference", label: "Referencia" }, { k: "cost", label: "Coste €" }, { k: "price", label: "Precio de venta €" }, { k: "active", label: "Activo", type: "check" }]}
      onSave={(v) => saveItem(app, { id: v.id, kind: v.kind, name: v.name, brand: v.brand || null, model: v.model || null, reference: v.reference || null, price_cents: toCents(v.price), cost_cents: toCents(v.cost), active: v.active !== false })} />}
  </Panel>;
}

// Formato que cualquier IA puede generar y Specula entiende.
const PROMPT = `Crea un equipo de protección contra incendios para Specula. Devuelve SOLO un JSON con este formato exacto:
{"formato":"specula-equipo-1","nombre":"","familia":"","simbolo_svg":"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64' fill='none' stroke='#c6a568' stroke-width='3'>...</svg>","comprobaciones":[["texto","Trimestral"],["texto","Semestral"],["texto","Anual"]]}
El equipo es: `;
export function cleanSvg(text) {
  let s = String(text || "");
  const a = s.indexOf("<svg"), b = s.lastIndexOf("</svg>");
  if (a < 0 || b < 0) throw new Error("No es un símbolo SVG válido.");
  s = s.slice(a, b + 6);
  if (/<script|<foreignObject|<image|\son\w+\s*=|javascript:|href\s*=/i.test(s) || s.length > 19000) throw new Error("El símbolo contiene algo no permitido.");
  if (!s.includes("xmlns=")) s = s.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  return s;
}
const Symbol = ({ svg }) => (svg ? <img className="symbol" alt="Símbolo" src={"data:image/svg+xml," + encodeURIComponent(svg)} /> : null);
const toText = (checks) => (checks || []).map(([t, p]) => `${t} | ${p}`).join("\n");
const fromText = (text) => String(text || "").split("\n").map((l) => l.split("|").map((x) => x.trim())).filter(([t]) => t).map(([t, p]) => [t, ["Trimestral", "Semestral", "Anual", "Quinquenal"].includes(p) ? p : "Anual"]);

function Equipment() {
  const app = useApp(), [form, setForm] = useState(null), [paste, setPaste] = useState(false), [busy, run] = useRun();
  return <Panel title="Equipos que no existían" actions={<>
    <Btn small icon={Copy} onClick={() => run(() => navigator.clipboard.writeText(PROMPT), "Instrucciones copiadas: pégalas en cualquier IA y escribe el equipo al final.")}>Copiar instrucciones para otra IA</Btn>
    <Btn small icon={Upload} onClick={() => setPaste(true)}>Pegar equipo de una IA</Btn>
    <Btn small gold icon={Plus} onClick={() => setForm({ family: "Otros equipos", checks: "Estado físico y fijación | Trimestral\nPrueba funcional | Anual", active: true })}>Crear equipo</Btn></>}>
    <Table rows={app.equipment} onRow={(e) => setForm({ ...e, checks: toText(e.checks) })} empty="Aún no has creado equipos propios." cols={[{ t: "Símbolo", r: (e) => <Symbol svg={e.symbol} />, v: () => "" }, { t: "Equipo", r: (e) => e.name }, { t: "Familia", r: (e) => e.family }, { t: "Comprobaciones", r: (e) => e.checks.length }, { t: "Activo", r: (e) => (e.active ? "Sí" : "No") }]} />
    {form && <FormModal title={form.id ? form.name : "Nuevo equipo"} onClose={() => setForm(null)} initial={form}
      fields={[{ k: "name", label: "Nombre del equipo", required: true }, { k: "family", label: "Familia", list: [...new Set(["Detección y alarma", "Extintores", "Agua", "Otros equipos", ...app.equipment.map((e) => e.family)])] },
        { k: "checks", label: "Comprobaciones: una por línea, «texto | Trimestral, Semestral o Anual»", type: "textarea", rows: 6 }, { k: "symbol", label: "Símbolo (dibújalo con IA o pega un SVG)", type: "custom", wide: true, render: (svg, set, v) => <SymbolTools svg={svg} set={set} name={v.name} /> }, { k: "active", label: "Activo", type: "check" }]}
      onSave={async (v) => {
        const row = { name: v.name.trim(), family: v.family || "Otros equipos", checks: fromText(v.checks), symbol: v.symbol?.trim() ? cleanSvg(v.symbol) : null, active: v.active !== false };
        if (form.id) await update("sp_labs_equipment", form.id, row); else await insert("sp_labs_equipment", { id: uid(), ...row });
        await app.reload("equipment");
      }} />}
    {paste && <FormModal title="Pegar equipo creado por una IA" save="Añadir" onClose={() => setPaste(false)} fields={[{ k: "json", label: "Pega aquí el JSON", type: "textarea", rows: 10, required: true }]}
      onSave={async (v) => {
        let x;
        try { x = JSON.parse(v.json.slice(v.json.indexOf("{"), v.json.lastIndexOf("}") + 1)); } catch { throw new Error("El texto no es un JSON válido."); }
        if (x.formato !== "specula-equipo-1" || !x.nombre) throw new Error("No tiene el formato specula-equipo-1.");
        await insert("sp_labs_equipment", { id: uid(), name: String(x.nombre).slice(0, 80), family: String(x.familia || "Otros equipos"), symbol: x.simbolo_svg ? cleanSvg(x.simbolo_svg) : null, checks: fromText(toText(x.comprobaciones)) });
        await app.reload("equipment");
      }} />}
  </Panel>;
}
function SymbolTools({ svg, set, name }) {
  const [idea, setIdea] = useState(""), [busy, run] = useRun();
  let shown = "";
  try { shown = svg ? cleanSvg(svg) : ""; } catch { /* aún no es un SVG completo */ }
  const what = idea || name || "";
  return <div className="symbol-field">
    <div className="symbol-tools"><Symbol svg={shown} /><input aria-label="Equipo a dibujar" placeholder={name || "¿Qué equipo dibujo?"} value={idea} onChange={(e) => setIdea(e.target.value)} />
      <Btn small icon={Sparkles} disabled={busy || !what.trim()} onClick={() => run(async () => set(cleanSvg(await ai("simbolo", what))), "Símbolo dibujado. Pulsa Guardar para quedártelo.")}>Dibujar con IA</Btn></div>
    <textarea id="f-symbol" rows={3} value={svg} onChange={(e) => set(e.target.value)} />
  </div>;
}

function Presets() {
  const app = useApp(), [edit, setEdit] = useState(null), [busy, run] = useRun();
  const rows = app.templates.filter((t) => t.kind === "presupuesto");
  const open = (t) => setEdit({ id: t?.id, name: t?.name || "", lines: (t?.data.lines || [{ description: "", qty: 1 }]).map((l) => ({ ...l, key: uid() })) });
  return <Panel title="Plantillas de presupuesto" actions={<Btn small gold icon={Plus} onClick={() => open()}>Nueva plantilla</Btn>}>
    <p className="hint">Una tabla preparada con equipos, tareas, coste y precio. En un presupuesto la eliges en «Cargar plantilla».</p>
    <Table rows={rows} onRow={open} empty="Sin plantillas." cols={[{ t: "Nombre", r: (t) => t.name }, { t: "Líneas", r: (t) => t.data.lines?.length }]} />
    {edit && <Modal wide title="Plantilla de presupuesto" onClose={() => setEdit(null)}>
      <div className="field"><label htmlFor="pname">Nombre</label><input id="pname" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
      <LineEditor lines={edit.lines} setLines={(lines) => setEdit({ ...edit, lines })} vat={app.prefs.vat ?? 21} />
      <div className="modal-actions">{edit.id && <Btn danger onClick={() => confirm("¿Borrar la plantilla?") && run(async () => { await remove("sp_biz_templates", edit.id); await app.reload("templates"); setEdit(null); })}>Borrar</Btn>}<span className="grow" />
        <Btn gold disabled={busy} onClick={() => run(async () => {
          if (!edit.name.trim()) throw new Error("Pon un nombre.");
          const row = { name: edit.name.trim(), data: { lines: edit.lines.filter((l) => l.description).map(({ key, ...l }) => l) } };
          if (edit.id) await update("sp_biz_templates", edit.id, row); else await insert("sp_biz_templates", { id: uid(), kind: "presupuesto", ...row });
          await app.reload("templates"); setEdit(null);
        }, "Plantilla guardada.")}>Guardar</Btn></div>
    </Modal>}
  </Panel>;
}

function Columns() {
  const app = useApp(), [busy, run] = useRun();
  const [cols, setCols] = useState((app.settings.columns || []).map((c) => ({ name: c.name, options: (c.options || []).join(", ") })));
  const [hide, setHide] = useState(app.settings.hide_cols || []);
  return <>
    <Panel title="Tus columnas" actions={<Btn small gold icon={Plus} onClick={() => setCols([...cols, { name: "", options: "" }])}>Añadir columna</Btn>}>
      <p className="hint">Aparecen en presupuestos y facturas. Se pueden rellenar a mano o elegir de la lista que escribas.</p>
      {cols.map((c, i) => <div className="ai-row" key={i}><input aria-label="Nombre de la columna" placeholder="Nombre (p. ej. Planta)" value={c.name} onChange={(e) => setCols(cols.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
        <input aria-label="Opciones del desplegable" placeholder="Opciones separadas por comas (opcional)" value={c.options} onChange={(e) => setCols(cols.map((x, j) => (j === i ? { ...x, options: e.target.value } : x)))} />
        <Btn icon={Trash2} aria-label="Quitar columna" onClick={() => setCols(cols.filter((_, j) => j !== i))} /></div>)}
    </Panel>
    <Panel title="Qué NO mostrar en los documentos">
      <div className="checks">{[["brand", "Marca"], ["operation", "Operación"], ["discount", "Descuento"]].map(([k, t]) => <label key={k}><input type="checkbox" checked={hide.includes(k)} onChange={(e) => setHide(e.target.checked ? [...hide, k] : hide.filter((x) => x !== k))} />Ocultar {t}</label>)}</div>
      <div className="actions end"><Btn gold disabled={busy} onClick={() => run(async () => {
        const columns = cols.filter((c) => c.name.trim()).map((c) => ({ name: c.name.trim().slice(0, 30), options: c.options.split(",").map((o) => o.trim()).filter(Boolean) }));
        await upsert("sp_biz_settings", { org_id: app.org.id, data: { ...app.settings, columns, hide_cols: hide } }, "org_id"); await app.reload("settings");
      }, "Columnas guardadas.")}>Guardar</Btn></div>
    </Panel>
  </>;
}

const DOC_KINDS = [["presupuesto", "Presupuestos"], ["albaran", "Albaranes"], ["factura", "Facturas"], ["pedido", "Pedidos"], ["informe", "Informes y fichas"], ["fichaje", "Registro de jornada"]];
function Templates() {
  const app = useApp(), [form, setForm] = useState(null), [busy, run] = useRun();
  const rows = app.templates.filter((t) => t.kind === "documento");
  const sample = { kind: "presupuesto", title: "Presupuesto", number: "P-0001", to: { label: "Cliente", lines: ["Cliente de ejemplo S.L.", "CIF B00000000", "Calle Ejemplo 1"] }, meta: [["Trabajo", "Instalación"]],
    blocks: [{ table: { cols: [{ t: "Descripción", w: 300 }, { t: "Cant.", w: 60, right: true }, { t: "Importe", w: 90, right: true }], rows: [["Extintor polvo ABC 6 kg", "4", "160,00 €"], ["Mano de obra", "2", "70,00 €"]] } }, { totals: [["Base imponible", "230,00 €"], ["IVA 21%", "48,30 €"], ["TOTAL", "278,30 €", true]] }] };
  const preview = (data, file) => run(async () => download(await buildPdf({ ...app, template: data, templateFile: file }, sample), "vista previa.pdf"));
  return <Panel title="Cómo se ven tus documentos" actions={<Btn small gold icon={Plus} onClick={() => setForm({ name: "Mi plantilla", top: 130, bottom: 90, left: 45, right: 45, color: "#a8842c", active: true, k_presupuesto: true, k_factura: true, k_albaran: true })}>Subir mi plantilla</Btn>}>
    <p className="hint">Sin plantilla propia se usa la genérica de Specula con tu logo y datos (Configuración). Tu plantilla debe ser <b>una sola página A4 vertical</b> en PDF, PNG o JPG, con tu cabecera y pie y el centro en blanco.</p>
    <div className="actions"><Btn icon={Eye} disabled={busy} onClick={() => preview(null)}>Ver la genérica</Btn></div>
    <Table rows={rows} empty="Usas la plantilla genérica en todos los documentos." onRow={(t) => setForm({ id: t.id, name: t.name, active: t.active, ...t.data, ...Object.fromEntries((t.data.doc_kinds || []).map((k) => ["k_" + k, true])) })}
      cols={[{ t: "Nombre", r: (t) => t.name }, { t: "Se usa en", r: (t) => DOC_KINDS.filter(([k]) => t.data.doc_kinds?.includes(k)).map((x) => x[1]).join(", ") }, { t: "Activa", r: (t) => (t.active ? "Sí" : "No") },
        { t: "", stop: true, r: (t) => <Btn small icon={Eye} onClick={() => preview(t.data)}>Probar</Btn> }]} />
    {form && <FormModal title="Plantilla propia" onClose={() => setForm(null)} initial={form}
      onDelete={form.id ? async () => { await remove("sp_biz_templates", form.id); await app.reload("templates"); } : undefined}
      fields={[{ k: "name", label: "Nombre", required: true }, { k: "file", label: form.path ? "Cambiar archivo (opcional)" : "Archivo A4 (PDF, PNG, JPG)", type: "file", accept: FILE_TYPES, required: !form.path },
        { k: "top", label: "Margen superior (puntos)", type: "number" }, { k: "bottom", label: "Margen inferior", type: "number" }, { k: "left", label: "Margen izquierdo", type: "number" }, { k: "right", label: "Margen derecho", type: "number" }, { k: "color", label: "Color de títulos", type: "color" },
        ...DOC_KINDS.map(([k, t]) => ({ k: "k_" + k, label: "Usar en " + t.toLowerCase(), type: "check" })), { k: "terms", label: "Texto legal o condiciones al final", type: "textarea" }, { k: "active", label: "Activa", type: "check" }]}
      onSave={async (v) => {
        let path = v.path;
        if (v.file) { const f = checkFile(v.file); path = await upload(`${app.org.id}/oficina/plantillas/${uid()}.${ext(f)}`, f); }
        const kinds = DOC_KINDS.map((x) => x[0]).filter((k) => v["k_" + k]);
        const clamp = (n, d) => Math.min(300, Math.max(0, Number(n === "" || n == null ? d : n)));
        const data = { path, doc_kinds: kinds, top: clamp(v.top, 130), bottom: clamp(v.bottom, 90), left: clamp(v.left, 45), right: clamp(v.right, 45), color: v.color, terms: v.terms || "" };
        // Cada tipo de documento usa una sola plantilla activa.
        if (v.active !== false) for (const t of rows) if (t.id !== form.id && t.active && t.data.doc_kinds?.some((k) => kinds.includes(k))) await update("sp_biz_templates", t.id, { data: { ...t.data, doc_kinds: t.data.doc_kinds.filter((k) => !kinds.includes(k)) } });
        if (form.id) await update("sp_biz_templates", form.id, { name: v.name, data, active: v.active !== false }); else await insert("sp_biz_templates", { id: uid(), kind: "documento", name: v.name, data, active: v.active !== false });
        await app.reload("templates");
      }} />}
  </Panel>;
}
