// Panel general y agenda: todo lo que requiere atención, con enlace a su registro.
import React, { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { list, insert, update, remove, uid, euros, fecha, hoy, addDays } from "./core.js";
import { Header, Btn, Panel, FormModal, useApp, useLoad } from "./ui.jsx";
import { overdue } from "./Docs.jsx";

export function useAgenda() {
  const app = useApp();
  return useLoad(async () => {
    const [docs, jobs, records, posts, signs] = await Promise.all([list("sp_biz_docs"), list("sp_work_orders", {}, "scheduled_on"), list("sp_biz_records"), list("sp_posts"), list("sp_sign_docs")]);
    const client = (id) => app.clients.find((c) => c.id === id)?.name || "";
    const events = [
      ...jobs.filter((j) => !["anulado", "hecho"].includes(j.status)).map((j) => ({ date: j.scheduled_on, type: "trabajo", text: `${j.work_type} · ${client(j.client_id)}`, go: ["jobs", j.id] })),
      ...docs.filter((d) => d.kind === "factura" && d.due_on && !["borrador", "pagada", "anulada"].includes(d.status)).map((d) => ({ date: d.due_on, type: d.side === "venta" ? "cobro" : "pago", text: `${d.number || "s/n"} · ${euros(d.total_cents - d.paid_cents)}`, go: ["invoices", d.id] })),
      ...app.installations.flatMap((i) => [["next_quarterly", "trimestral"], ["next_annual", "anual"]].filter(([k]) => i[k]).map(([k, t]) => ({ date: i[k], type: "revisión", text: `Revisión ${t} · ${i.name}`, go: ["installations", i.id] }))),
      ...records.filter((r) => r.kind === "agenda" && r.on_date && r.status !== "cancelada").map((r) => ({ date: r.on_date, type: "cita", text: `${r.data.time ? r.data.time + " " : ""}${r.title}`, record: r })),
      ...records.filter((r) => r.kind === "vehiculo").flatMap((r) => [["itv", "ITV"], ["insurance", "Seguro"]].filter(([k]) => r.data[k]).map(([k, t]) => ({ date: r.data[k], type: "vehículo", text: `${t} · ${r.title}`, go: ["vehicles"] }))),
    ].sort((a, b) => a.date.localeCompare(b.date));
    return { docs, jobs, records, posts, signs, events };
  }, [app.installations, app.clients]);
}

export function Dashboard() {
  const app = useApp();
  const [d] = useAgenda();
  if (!d) return <p className="empty">Cargando…</p>;
  const month = hoy().slice(0, 7);
  const sales = d.docs.filter((x) => x.side === "venta" && x.kind === "factura" && !["borrador", "anulada"].includes(x.status));
  const buys = d.docs.filter((x) => x.side === "compra" && x.kind === "factura" && x.status !== "anulada");
  const sum = (rows) => rows.reduce((a, x) => a + x.total_cents - x.paid_cents, 0);
  const late = d.docs.filter(overdue);
  const low = d.records.filter((r) => r.kind === "almacen" && Number(r.data.qty) <= Number(r.data.min || 0));
  const cards = [
    [euros(sales.filter((x) => x.doc_date?.startsWith(month)).reduce((a, x) => a + x.base_cents, 0)), "Facturado este mes (sin IVA)", ["invoices"]],
    [euros(sum(sales)), "Pendiente de cobro", ["finance"]], [euros(sum(buys)), "Pendiente de pago", ["finance"]],
    [late.length, "Facturas vencidas", ["finance"], late.length],
    [d.jobs.filter((j) => !["hecho", "anulado"].includes(j.status)).length, "Trabajos abiertos", ["jobs"]],
    [d.posts.filter((p) => p.status !== "cerrado").length, "Urgencias abiertas", ["incidents"], d.posts.some((p) => p.status !== "cerrado" && p.priority === "critica")],
    [d.signs.filter((s) => s.status === "pendiente").length, "Firmas pendientes", ["employees"]],
    [low.length, "Materiales bajo mínimo", ["inventory"], low.length],
  ];
  const soon = d.events.filter((e) => e.date <= addDays(hoy(), 14)).slice(0, 25);
  return <>
    <Header eyebrow="GENERAL" title={`Hola, ${app.me.member.full_name.split(" ")[0]}`} sub={new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}>
      <Btn icon={Plus} onClick={() => app.go("quotes", "new")}>Presupuesto</Btn><Btn icon={Plus} onClick={() => app.go("invoices", "new", "venta.factura")}>Factura</Btn><Btn gold icon={Plus} onClick={() => app.go("jobs")}>Trabajo</Btn></Header>
    <div className="cards">{cards.map(([n, t, to, alert]) => <button key={t} className={"card" + (alert ? " alert" : "")} onClick={() => app.go(...to)}><b>{n}</b><span>{t}</span></button>)}</div>
    <Panel title="Vencido y próximos 14 días"><EventList events={soon} /></Panel>
  </>;
}
function EventList({ events, onRecord }) {
  const app = useApp();
  if (!events.length) return <p className="empty">Nada programado.</p>;
  return <div className="events">{events.map((e, i) => <button key={i} className={e.date < hoy() ? "late" : ""} onClick={() => (e.record ? (onRecord ? onRecord(e.record) : app.go("calendar")) : app.go(...e.go))}>
    <time>{fecha(e.date)}</time><em>{e.type}</em><span>{e.text}</span></button>)}</div>;
}

export function Calendar() {
  const app = useApp();
  const [d, again] = useAgenda();
  const [month, setMonth] = useState(hoy().slice(0, 7)), [day, setDay] = useState(hoy()), [form, setForm] = useState(null);
  const move = (n) => { const x = new Date(month + "-15T12:00:00"); x.setMonth(x.getMonth() + n); setMonth(x.toLocaleDateString("sv-SE").slice(0, 7)); };
  const first = new Date(month + "-01T12:00:00"), offset = (first.getDay() + 6) % 7, count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const events = d?.events || [];
  return <>
    <Header eyebrow="GENERAL" title="Agenda" sub="Citas, trabajos, revisiones, cobros, pagos y vehículos"><Btn gold icon={Plus} onClick={() => setForm({ on_date: day })}>Nueva cita</Btn></Header>
    <Panel title={first.toLocaleDateString("es-ES", { month: "long", year: "numeric" })} actions={<><Btn small icon={ChevronLeft} aria-label="Mes anterior" onClick={() => move(-1)} /><Btn small icon={ChevronRight} aria-label="Mes siguiente" onClick={() => move(1)} /></>}>
      <div className="month">{["L", "M", "X", "J", "V", "S", "D"].map((x) => <b key={x}>{x}</b>)}
        {Array.from({ length: offset }, (_, i) => <span key={"o" + i} />)}
        {Array.from({ length: count }, (_, i) => { const date = `${month}-${String(i + 1).padStart(2, "0")}`, n = events.filter((e) => e.date === date).length;
          return <button key={date} className={(date === day ? "on " : "") + (date === hoy() ? "today" : "")} onClick={() => setDay(date)}>{i + 1}{n > 0 && <em>{n}</em>}</button>; })}
      </div>
    </Panel>
    <Panel title={fecha(day)}><EventList events={events.filter((e) => e.date === day)} onRecord={(r) => setForm({ id: r.id, title: r.title, on_date: r.on_date, status: r.status, client_id: r.client_id, user_id: r.user_id, ...r.data })} /></Panel>
    {form && <FormModal title={form.id ? "Cita" : "Nueva cita"} onClose={() => setForm(null)} initial={{ status: "pendiente", ...form }}
      fields={[{ k: "title", label: "Actividad", required: true, wide: true }, { k: "on_date", label: "Fecha", type: "date", required: true }, { k: "time", label: "Hora", type: "time" },
        { k: "client_id", label: "Cliente", type: "select", options: app.clients.map((c) => [c.id, c.name]) }, { k: "user_id", label: "Responsable", type: "select", options: app.team.filter((m) => m.active).map((m) => [m.user_id, m.full_name]) },
        { k: "status", label: "Estado", type: "select", options: [["pendiente", "Pendiente"], ["realizada", "Realizada"], ["cancelada", "Cancelada"]] }, { k: "notes", label: "Detalles", type: "textarea", improve: true }]}
      onDelete={form.id ? async () => { await remove("sp_biz_records", form.id); again(); } : undefined}
      onSave={async (v) => {
        const row = { title: v.title, on_date: v.on_date, status: v.status, client_id: v.client_id || null, user_id: v.user_id || null, data: { time: v.time || null, notes: v.notes || null } };
        if (form.id) await update("sp_biz_records", form.id, row); else await insert("sp_biz_records", { id: uid(), kind: "agenda", ...row });
        again();
      }} />}
  </>;
}
