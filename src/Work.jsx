// Trabajos, instalaciones y equipos, urgencias y comunicación interna (compartidos con Comercial).
import React, { useEffect, useRef, useState } from "react";
import { Plus, Download, ArrowLeft, Pencil, Send } from "lucide-react";
import { supabase, list, insert, update, upsert, rpc, uid, fecha, hora, hoy, euros, toCents, fromCents, csv, explain, signedBlob, download } from "./core.js";
import { savePdf } from "./pdf.js";
import { Header, Btn, Panel, Table, Tabs, Badge, FormModal, Fields, KV, useApp, useLoad, useRun, Improve } from "./ui.jsx";
import { DeliveryForm, NoteTable } from "./Docs.jsx";
import { EQUIPMENT, WORK_TYPES, ACTIONS } from "./checklists.js";

const staff = (app) => app.team.filter((m) => m.active).map((m) => [m.user_id, m.full_name]);
const nameOf = (app, id) => app.team.find((m) => m.user_id === id)?.full_name;
const CATEGORY = [["mantenimiento", "Mantenimiento"], ["correctivo", "Correctivo"], ["urgencia", "Urgencia"]];
const JSTATE = [["pendiente", "Pendiente"], ["en_curso", "En curso"], ["pausado", "Pausado"], ["incompleto", "Incompleto"], ["hecho", "Hecho"], ["anulado", "Anulado"]];

export function JobTable({ jobs }) {
  const app = useApp();
  return <Table rows={jobs} onRow={(j) => app.go("jobs", j.id)} empty="No hay trabajos." cols={[
    { t: "Fecha", r: (j) => fecha(j.scheduled_on), v: (j) => j.scheduled_on }, { t: "Cliente", r: (j) => app.clients.find((c) => c.id === j.client_id)?.name },
    { t: "Trabajo", r: (j) => j.work_type }, { t: "Técnico", r: (j) => nameOf(app, j.assigned_to) || "Sin asignar" }, { t: "Estado", r: (j) => <Badge s={j.status} />, v: (j) => j.status }]} />;
}

function JobForm({ job, onClose, onSaved }) {
  const app = useApp();
  return <FormModal title={job ? "Editar trabajo" : "Nuevo trabajo"} onClose={onClose} initial={job || { category: "mantenimiento", scheduled_on: hoy(), work_type: WORK_TYPES[0] }}
    fields={(v) => [{ k: "client_id", label: "Cliente", type: "select", required: true, options: app.clients.map((c) => [c.id, c.name]) },
      { k: "installation_id", label: "Instalación", type: "select", options: app.installations.filter((i) => i.client_id === v.client_id).map((i) => [i.id, i.name]) },
      { k: "category", label: "Tipo", type: "select", required: true, options: CATEGORY }, { k: "work_type", label: "Operación", required: true, list: [...app.catalog.filter((c) => c.kind === "operacion" && c.active).map((c) => c.name), ...WORK_TYPES] },
      { k: "scheduled_on", label: "Fecha prevista", type: "date", required: true }, { k: "assigned_to", label: "Técnico", type: "select", options: staff(app) },
      job && { k: "status", label: "Estado", type: "select", options: JSTATE }, { k: "notes", label: "Instrucciones para el técnico", type: "textarea", improve: true }]}
    onSave={async (v) => {
      const row = { client_id: v.client_id, installation_id: v.installation_id || null, category: v.category, work_type: v.work_type, scheduled_on: v.scheduled_on, assigned_to: v.assigned_to || null, notes: v.notes || null, ...(job ? { status: v.status } : {}) };
      if (job) await update("sp_work_orders", job.id, row); else await insert("sp_work_orders", { id: uid(), ...row });
      onSaved?.();
    }} />;
}

export function Jobs({ id }) {
  const app = useApp();
  const [jobs, again] = useLoad(() => list("sp_work_orders", {}, "scheduled_on"));
  const [form, setForm] = useState(false), [filter, setFilter] = useState("abiertos");
  if (id && jobs) {
    const job = jobs.find((j) => j.id === id);
    return job ? <Job job={job} reload={again} /> : <p className="empty">Trabajo no encontrado.</p>;
  }
  const shown = jobs?.filter((j) => filter === "todos" || (filter === "hechos" ? j.status === "hecho" : !["hecho", "anulado"].includes(j.status)));
  return <>
    <Header eyebrow="OPERACIONES" title="Trabajos" sub="Lo que asignes aquí le aparece al técnico en Comercial"><Btn gold icon={Plus} onClick={() => setForm(true)}>Nuevo trabajo</Btn></Header>
    <Tabs value={filter} onChange={setFilter} tabs={[["abiertos", "Abiertos"], ["hechos", "Hechos"], ["todos", "Todos"]]} />
    <Panel><JobTable jobs={shown} /></Panel>
    {form && <JobForm onClose={() => setForm(false)} onSaved={again} />}
  </>;
}

function Job({ job, reload }) {
  const app = useApp();
  const [edit, setEdit] = useState(false), [note, setNote] = useState(false), [money, setMoney] = useState(false);
  const [events] = useLoad(() => list("sp_work_events", { order_id: job.id }, "at", true), [job.id]);
  const [amount, againAmount] = useLoad(async () => (await list("sp_order_amounts", { order_id: job.id }, "order_id")), [job.id]);
  const [notes, againNotes] = useLoad(() => list("sp_delivery_notes", { order_id: job.id }), [job.id]);
  const client = app.clients.find((c) => c.id === job.client_id), site = app.installations.find((i) => i.id === job.installation_id);
  const doc = () => ({ kind: "informe", title: "Parte de trabajo", date: job.scheduled_on, to: { label: "Cliente", lines: [client?.name, client?.tax_id, client?.address] },
    meta: [["Trabajo", job.work_type], ["Instalación", site?.name], ["Técnico", nameOf(app, job.assigned_to)], ["Estado", job.status]],
    blocks: [job.notes && { h: "Instrucciones" }, job.notes && { p: job.notes }, events?.length && { h: "Actividad" }, events?.length && { table: { cols: [{ t: "Fecha y hora", w: 130 }, { t: "Acción", w: 90 }, { t: "Técnico", w: 120 }, { t: "Nota", w: 180 }], rows: events.map((e) => [fecha(e.at) + " " + hora(e.at), e.action, e.user_name, e.note]) } }],
    sign: [["Técnico", nameOf(app, job.assigned_to)], ["Conforme cliente", ""]] });
  return <>
    <Header eyebrow="TRABAJO" title={job.work_type} sub={client?.name}>
      <Btn icon={ArrowLeft} onClick={() => history.back()}>Volver</Btn><Btn icon={Pencil} onClick={() => setEdit(true)}>Editar</Btn>
      <Btn icon={Download} onClick={() => savePdf(app, doc()).catch((e) => app.toast(e.message))}>PDF</Btn>
    </Header>
    <Panel title="Datos" actions={<Badge s={job.status} />}>
      <KV items={[["Cliente", client && <button className="link" onClick={() => app.go("clients", client.id)}>{client.name}</button>],
        ["Instalación", site && <button className="link" onClick={() => app.go("installations", site.id)}>{site.name}</button>], ["Fecha", fecha(job.scheduled_on)], ["Técnico", nameOf(app, job.assigned_to)],
        ["Importe", <button className="link" onClick={() => setMoney(true)}>{amount?.length ? euros(amount[0].cents) : "Poner importe"}</button>], ["Instrucciones", job.notes]]} />
    </Panel>
    <Panel title="Actividad del técnico"><Table rows={events} search={false} empty="Todavía no ha empezado." cols={[{ t: "Cuándo", r: (e) => fecha(e.at) + " " + hora(e.at) }, { t: "Acción", r: (e) => e.action }, { t: "Técnico", r: (e) => e.user_name }, { t: "Nota", r: (e) => e.note }]} /></Panel>
    <Panel title="Albaranes" actions={<Btn small gold icon={Plus} onClick={() => setNote(true)}>Nuevo albarán</Btn>}><NoteTable notes={notes} /></Panel>
    {edit && <JobForm job={job} onClose={() => setEdit(false)} onSaved={reload} />}
    {note && <DeliveryForm initial={{ client_id: job.client_id, installation_id: job.installation_id, order_id: job.id }} onClose={() => setNote(false)} onSaved={againNotes} />}
    {money && <FormModal title="Importe del trabajo" onClose={() => setMoney(false)} initial={{ amount: fromCents(amount?.[0]?.cents) }} fields={[{ k: "amount", label: "Importe sin IVA €", required: true }]}
      onSave={async (v) => { await upsert("sp_order_amounts", { order_id: job.id, org_id: app.org.id, cents: toCents(v.amount) }, "order_id"); againAmount(); }} />}
  </>;
}

// ---------- Instalaciones y equipos ----------
export function InstallationTable({ rows }) {
  const app = useApp();
  return <Table rows={rows} onRow={(i) => app.go("installations", i.id)} empty="No hay instalaciones." cols={[
    { t: "Instalación", r: (i) => i.name }, { t: "Cliente", r: (i) => app.clients.find((c) => c.id === i.client_id)?.name }, { t: "Dirección", r: (i) => i.address },
    { t: "Próx. trimestral", r: (i) => fecha(i.next_quarterly), v: (i) => i.next_quarterly }, { t: "Próx. anual", r: (i) => fecha(i.next_annual), v: (i) => i.next_annual }]} />;
}
export function InstallationForm({ initial, onClose }) {
  const app = useApp();
  return <FormModal title={initial.id ? "Editar instalación" : "Nueva instalación"} onClose={onClose} initial={initial}
    fields={[{ k: "client_id", label: "Cliente", type: "select", required: true, options: app.clients.map((c) => [c.id, c.name]) }, { k: "name", label: "Nombre", required: true },
      { k: "address", label: "Dirección", wide: true }, { k: "next_quarterly", label: "Próxima trimestral", type: "date" }, { k: "next_annual", label: "Próxima anual", type: "date" }, { k: "notes", label: "Notas", type: "textarea" }]}
    onSave={async (v) => {
      const row = { client_id: v.client_id, name: v.name, address: v.address || null, notes: v.notes || null, next_quarterly: v.next_quarterly || null, next_annual: v.next_annual || null };
      if (initial.id) await update("sp_installations", initial.id, row); else await insert("sp_installations", { id: uid(), ...row });
      await app.reload("installations");
    }} />;
}

export function Installations({ id }) {
  const app = useApp();
  const [add, setAdd] = useState(false);
  if (id) { const site = app.installations.find((i) => i.id === id); return site ? <Installation site={site} /> : <p className="empty">Instalación no encontrada.</p>; }
  return <>
    <Header eyebrow="OPERACIONES" title="Instalaciones" sub="Pulsa una para ver sus equipos"><Btn gold icon={Plus} onClick={() => setAdd(true)}>Nueva instalación</Btn></Header>
    <Panel><InstallationTable rows={app.installations} /></Panel>
    {add && <InstallationForm initial={{}} onClose={() => setAdd(false)} />}
  </>;
}

function Installation({ site }) {
  const app = useApp();
  const client = app.clients.find((c) => c.id === site.client_id);
  const [elements, again] = useLoad(() => list("sp_elements", { installation_id: site.id }, "type", true), [site.id]);
  const [inspections] = useLoad(() => list("sp_inspections", { installation_id: site.id }, "done_on"), [site.id]);
  const [edit, setEdit] = useState(false), [element, setElement] = useState(null);
  const active = (elements || []).filter((e) => !e.removed);
  const types = [...new Set([...EQUIPMENT.map((e) => e[0]), ...app.equipment.filter((e) => e.active).map((e) => e.name), ...app.catalog.filter((c) => c.kind === "nomenclatura" && c.active).map((c) => c.name)])];
  const actions = [...new Set(["Revisión mantenedora", ...app.catalog.filter((c) => c.kind === "accion" && c.active).map((c) => c.name), ...ACTIONS])];
  const symbol = (type) => { const s = app.equipment.find((e) => e.name === type)?.symbol; return s ? <img className="symbol" alt="" src={"data:image/svg+xml," + encodeURIComponent(s)} /> : null; };
  const cols = [{ t: "Equipo", r: (e) => <>{symbol(e.type)}{e.type}</>, v: (e) => e.type }, { t: "Identificador", r: (e) => e.identifier }, { t: "Ubicación", r: (e) => [e.location, e.zone && "Zona " + e.zone].filter(Boolean).join(" · ") },
    { t: "Marca y modelo", r: (e) => [e.brand, e.model].filter(Boolean).join(" ") }, { t: "Nº serie", r: (e) => e.serial }, { t: "Retimbrado", r: (e) => fecha(e.retest_on), v: (e) => e.retest_on },
    { t: "Acción marcada", r: (e) => e.default_action || "Revisión mantenedora" }];
  const doc = () => ({ kind: "informe", title: "Relación de equipos", to: { label: "Cliente", lines: [client?.name, client?.tax_id, client?.address] }, meta: [["Instalación", site.name], ["Dirección", site.address], ["Equipos", String(active.length)]],
    blocks: [{ table: { cols: [{ t: "Equipo", w: 100 }, { t: "Identif.", w: 60 }, { t: "Ubicación", w: 120 }, { t: "Marca", w: 80 }, { t: "Nº serie", w: 80 }, { t: "Retimbrado", w: 62 }], rows: active.map((e) => [e.type, e.identifier, e.location, e.brand, e.serial, fecha(e.retest_on)]) } }] });
  return <>
    <Header eyebrow="INSTALACIÓN" title={site.name} sub={site.address}>
      <Btn icon={ArrowLeft} onClick={() => history.back()}>Volver</Btn><Btn icon={Pencil} onClick={() => setEdit(true)}>Editar</Btn>
      <Btn icon={Download} onClick={() => savePdf(app, doc()).catch((e) => app.toast(e.message))}>PDF</Btn>
      {client && <Btn onClick={() => app.go("clients", client.id)}>Ver cliente</Btn>}
    </Header>
    <Panel title={`Equipos (${active.length})`} actions={<><Btn small onClick={() => csv("equipos " + site.name, ["Tipo", "Identificador", "Ubicación", "Marca", "Modelo", "Serie"], active.map((e) => [e.type, e.identifier, e.location, e.brand, e.model, e.serial]))}>CSV</Btn><Btn small gold icon={Plus} onClick={() => setElement({})}>Añadir equipo</Btn></>}>
      <Table rows={elements && active} onRow={setElement} empty="Sin equipos." cols={cols} />
    </Panel>
    <Panel title="Revisiones"><Table rows={inspections} search={false} empty="Sin revisiones." cols={[{ t: "Fecha", r: (i) => fecha(i.done_on) }, { t: "Tipo", r: (i) => i.kind }, { t: "Técnico", r: (i) => i.technician }, { t: "Estado", r: (i) => <Badge s={i.closed ? "cerrado" : "borrador"} /> }, { t: "Resumen", r: (i) => i.summary || i.observations }]} /></Panel>
    {edit && <InstallationForm initial={site} onClose={() => setEdit(false)} />}
    {element && <FormModal title={element.id ? "Equipo" : "Nuevo equipo"} onClose={() => setElement(null)} initial={element}
      fields={[{ k: "type", label: "Tipo de equipo", required: true, list: types }, { k: "identifier", label: "Identificador" }, { k: "location", label: "Ubicación" }, { k: "zone", label: "Zona" },
        { k: "brand", label: "Marca" }, { k: "model", label: "Modelo" }, { k: "serial", label: "Nº de serie" }, { k: "made_on", label: "Fecha de fabricación", type: "date" }, { k: "retest_on", label: "Retimbrado", type: "date" },
        { k: "default_action", label: "Acción que verá marcada el técnico (vacío = Revisión mantenedora)", list: actions, wide: true }, element.id && { k: "removed", label: "Retirado", type: "check" }]}
      onSave={async (v) => {
        const row = Object.fromEntries(["type", "identifier", "location", "zone", "brand", "model", "serial", "made_on", "retest_on", "default_action"].map((k) => [k, v[k] || null]));
        if (element.id) await update("sp_elements", element.id, { ...row, removed: Boolean(v.removed) }); else await insert("sp_elements", { id: uid(), installation_id: site.id, ...row });
        again();
      }} />}
  </>;
}

// ---------- Urgencias, incidencias y avisos ----------
export function Incidents({ id }) {
  const app = useApp();
  const [posts, again] = useLoad(() => list("sp_posts"));
  const [form, setForm] = useState(false);
  const post = posts?.find((p) => p.id === id);
  if (id && post) return <Post post={post} reload={again} />;
  return <>
    <Header eyebrow="CONTROL" title="Urgencias e incidencias" sub="Compartidas con los técnicos"><Btn gold icon={Plus} onClick={() => setForm(true)}>Nueva</Btn></Header>
    <Panel><Table rows={posts} onRow={(p) => app.go("incidents", p.id)} cols={[{ t: "Fecha", r: (p) => fecha(p.created_at), v: (p) => p.created_at }, { t: "Asunto", r: (p) => p.title }, { t: "Cliente", r: (p) => p.client_name },
      { t: "Prioridad", r: (p) => <Badge s={p.priority} />, v: (p) => p.priority }, { t: "De", r: (p) => p.author_name }, { t: "Responsable", r: (p) => p.taken_by_name }, { t: "Estado", r: (p) => <Badge s={p.status} />, v: (p) => p.status }]} /></Panel>
    {form && <FormModal title="Nueva urgencia o aviso" onClose={() => setForm(false)} initial={{ priority: "normal", kind: "urgencia_muro" }}
      fields={[{ k: "title", label: "Asunto", required: true, wide: true }, { k: "client_id", label: "Cliente", type: "select", options: app.clients.map((c) => [c.id, c.name]) }, { k: "to_user", label: "Para (vacío = todos)", type: "select", options: staff(app) },
        { k: "priority", label: "Prioridad", type: "select", options: [["normal", "Normal"], ["alta", "Alta"], ["critica", "Crítica"]] }, { k: "due_on", label: "Fecha límite", type: "date" }, { k: "body", label: "Detalle", type: "textarea", improve: true }]}
      onSave={async (v) => {
        const c = app.clients.find((x) => x.id === v.client_id);
        await insert("sp_posts", { id: uid(), kind: "urgencia_muro", title: v.title, body: v.body || "", priority: v.priority || "normal", due_on: v.due_on || null, to_user: v.to_user || null,
          client_id: c?.id || null, client_name: c?.name || null, address: c?.address || null, phone: c?.phone || null });
        again();
      }} />}
  </>;
}
function Post({ post, reload }) {
  const app = useApp();
  const [notes, again] = useLoad(() => list("sp_post_notes", { post_id: post.id }, "created_at", true), [post.id]);
  const [v, setV] = useState({ body: "", status: "", responsible: "" }), [busy, run] = useRun();
  const doc = () => ({ kind: "informe", title: "Incidencia", date: post.created_at, to: post.client_name && { label: "Cliente", lines: [post.client_name, post.address, post.phone] },
    meta: [["Asunto", post.title], ["Prioridad", post.priority], ["Estado", post.status], ["Responsable", post.taken_by_name]],
    blocks: [{ p: post.body }, notes?.length && { h: "Seguimiento" }, notes?.length && { table: { cols: [{ t: "Fecha", w: 90 }, { t: "Quién", w: 100 }, { t: "Nota", w: 320 }], rows: notes.map((n) => [fecha(n.created_at), n.author_name, n.body]) } }] });
  return <>
    <Header eyebrow="INCIDENCIA" title={post.title} sub={[post.client_name, post.address, post.phone].filter(Boolean).join(" · ")}>
      <Btn icon={ArrowLeft} onClick={() => app.go("incidents")}>Volver</Btn><Btn icon={Download} onClick={() => savePdf(app, doc()).catch((e) => app.toast(e.message))}>PDF</Btn></Header>
    <Panel title="Detalle" actions={<Badge s={post.status} />}><p className="pre">{post.body || "Sin detalle."}</p>
      {(post.files || []).map((f) => <Btn key={f.path} small icon={Download} onClick={() => signedBlob(f.path).then((b) => download(b, f.name || "adjunto")).catch((e) => app.toast(e.message))}>{f.name || "Adjunto"}</Btn>)}
      {post.client_id && <div className="actions"><Btn onClick={() => app.go("clients", post.client_id)}>Ver cliente</Btn></div>}</Panel>
    <Panel title="Seguimiento">
      {notes?.map((n) => <p key={n.id} className="note"><b>{n.author_name}</b> <small>{fecha(n.created_at)} {hora(n.created_at)}{n.status ? " · " + n.status : ""}</small><br />{n.body}</p>)}
      <Fields value={v} onChange={setV} fields={[{ k: "status", label: "Cambiar estado", type: "select", options: [["abierto", "Abierto"], ["en_curso", "En curso"], ["cerrado", "Cerrado"]] }, { k: "responsible", label: "Responsable", type: "select", options: staff(app) }, { k: "body", label: "Nota", type: "textarea" }]} />
      <div className="actions end"><Btn gold disabled={busy || (!v.body && !v.status && !v.responsible)} onClick={() => run(async () => { await insert("sp_post_notes", { post_id: post.id, body: v.body, status: v.status || null, responsible: v.responsible || null }); setV({ body: "", status: "", responsible: "" }); again(); reload(); }, "Anotado.")}>Añadir</Btn></div>
    </Panel>
  </>;
}

export function Chat() {
  const app = useApp();
  const me = app.me.member.user_id;
  const [groups, againGroups] = useLoad(() => list("sp_groups", {}, "name", true));
  const [channel, setChannel] = useState("general"), [text, setText] = useState(""), [msgs, setMsgs] = useState([]), [group, setGroup] = useState(false);
  const end = useRef();
  useEffect(() => {
    let alive = true;
    const load = async () => { const { data, error } = await supabase.from("sp_messages").select("*").eq("channel", channel).order("created_at", { ascending: false }).limit(200); if (error) app.toast(explain(error.message)); else if (alive) setMsgs(data.reverse()); };
    setMsgs([]); load();
    const t = setInterval(load, 8000);
    return () => { alive = false; clearInterval(t); };
  }, [channel]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [msgs.length]);
  const channels = [["general", "General"], ...(groups || []).map((g) => ["grupo:" + g.id, "Grupo · " + g.name]),
    ...app.team.filter((m) => m.active && m.user_id !== me).map((m) => ["dm:" + [me, m.user_id].sort().join(":"), m.full_name])];
  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const { error } = await supabase.from("sp_messages").insert({ channel, body: text.trim() });
    if (error) return app.toast(explain(error.message));
    setText("");
    const { data } = await supabase.from("sp_messages").select("*").eq("channel", channel).order("created_at", { ascending: false }).limit(200);
    if (data) setMsgs(data.reverse());
  }
  return <>
    <Header eyebrow="CONTROL" title="Comunicación interna" sub="El mismo chat que usan los técnicos"><Btn icon={Plus} onClick={() => setGroup(true)}>Nuevo grupo</Btn></Header>
    <div className="chat">
      <div className="channels">{channels.map(([k, t]) => <button key={k} className={channel === k ? "on" : ""} onClick={() => setChannel(k)}>{t}</button>)}</div>
      <Panel>
        <div className="messages">{msgs.map((m) => <div key={m.id} className={m.sender === me ? "msg mine" : "msg"}><small>{m.sender_name} · {fecha(m.created_at)} {hora(m.created_at)}</small><p>{m.body}</p></div>)}<div ref={end} />{!msgs.length && <p className="empty">Sin mensajes.</p>}</div>
        <form className="ai-row" onSubmit={send}><input aria-label="Mensaje" placeholder="Escribe un mensaje…" value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} /><Improve value={text} onChange={setText} /><button className="btn gold" aria-label="Enviar"><Send size={16} /></button></form>
      </Panel>
    </div>
    {group && <FormModal title="Nuevo grupo" onClose={() => setGroup(false)}
      fields={[{ k: "name", label: "Nombre del grupo", required: true, wide: true }, ...app.team.filter((m) => m.active && m.user_id !== me).map((m) => ({ k: "m" + m.user_id, label: m.full_name, type: "check" }))]}
      onSave={async (v) => { await insert("sp_groups", { name: v.name, members: [me, ...app.team.filter((m) => v["m" + m.user_id]).map((m) => m.user_id)] }); againGroups(); }} />}
  </>;
}
