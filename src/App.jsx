import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutDashboard, CalendarDays, Users, Truck, Receipt, FileText, PackageCheck, ShoppingCart, Calculator, Wallet, ArrowLeftRight,
  Wrench, Building2, UsersRound, Clock, Boxes, Car, FolderOpen, BarChart3, Siren, MessageSquare, Bot, FlaskConical, Settings as Cog, PenLine, Menu, Search, LogOut, Plus, X } from "lucide-react";
import { supabase, configured, rpc, list, explain, norm } from "./core.js";
import { App as Ctx, Emblem, Btn, Modal, Fields } from "./ui.jsx";
import { Dashboard, Calendar } from "./Home.jsx";
import { Parties } from "./Parties.jsx";
import { DocPage, QuotePage, DeliveryPage } from "./Docs.jsx";
import { Jobs, Installations, Incidents, Chat } from "./Work.jsx";
import { Team, Timeclock, MySign } from "./Team.jsx";
import { Accounting, Treasury, Expenses, Reports } from "./Money.jsx";
import { Inventory, Vehicles, Documents, Assistant, Settings } from "./Office.jsx";
import { Labs } from "./Labs.jsx";

const NAV = [
  ["GENERAL", [["dashboard", "Panel general", LayoutDashboard], ["calendar", "Agenda", CalendarDays]]],
  ["GESTIÓN EMPRESARIAL", [["clients", "Clientes", Users], ["suppliers", "Proveedores", Truck], ["quotes", "Presupuestos", FileText], ["delivery", "Albaranes", PackageCheck],
    ["invoices", "Facturación", Receipt], ["orders", "Pedidos", ShoppingCart], ["accounting", "Contabilidad", Calculator], ["finance", "Tesorería", Wallet], ["expenses", "Gastos e ingresos", ArrowLeftRight]]],
  ["OPERACIONES", [["jobs", "Trabajos", Wrench], ["installations", "Instalaciones", Building2], ["employees", "Personal y técnicos", UsersRound], ["timeclock", "Fichajes", Clock],
    ["inventory", "Almacén", Boxes], ["vehicles", "Vehículos", Car], ["documents", "Documentación", FolderOpen]]],
  ["CONTROL", [["reports", "Informes", BarChart3], ["incidents", "Urgencias e incidencias", Siren], ["community", "Comunicación interna", MessageSquare], ["mysign", "Mis firmas", PenLine],
    ["ai", "SPECULA AI", Bot], ["labs", "SpeculaLabs", FlaskConical], ["settings", "Configuración", Cog]]],
];
const PAGES = { dashboard: Dashboard, calendar: Calendar, clients: (p) => <Parties {...p} side="venta" />, suppliers: (p) => <Parties {...p} side="compra" />,
  quotes: QuotePage, delivery: DeliveryPage, invoices: (p) => <DocPage {...p} kind="factura" />, orders: (p) => <DocPage {...p} kind="pedido" />,
  accounting: Accounting, finance: Treasury, expenses: Expenses, jobs: Jobs, installations: Installations, employees: Team, timeclock: Timeclock,
  inventory: Inventory, vehicles: Vehicles, documents: Documents, reports: Reports, incidents: Incidents, community: Chat, mysign: MySign, ai: Assistant, labs: Labs, settings: Settings };

const read = () => { const [page, id, tab] = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent); return { page: PAGES[page] ? page : "dashboard", id: id || null, tab: tab || null }; };

// Datos compartidos entre pantallas.
const LOADERS = {
  clients: () => list("sp_clients", {}, "name", true),
  suppliers: () => list("sp_suppliers", {}, "name", true),
  installations: () => list("sp_installations", {}, "name", true),
  team: () => rpc("sp_biz_team"),
  catalog: () => rpc("sp_biz_catalog"),
  templates: () => list("sp_biz_templates", {}, "name", true),
  equipment: () => list("sp_labs_equipment", {}, "name", true),
  settings: async () => (await supabase.from("sp_biz_settings").select("data").maybeSingle()).data?.data || {},
  prefs: async () => (await supabase.from("sp_org_prefs").select("*").maybeSingle()).data || {},
  brand: async () => (await supabase.from("sp_branding").select("*").maybeSingle()).data || null,
  ui: () => rpc("sp_ui_get", { p_app: "business" }),
};

function Workspace({ me, profile, toast, onSignOut }) {
  const [route, setRoute] = useState(read), [menu, setMenu] = useState(false), [data, setData] = useState(null), [search, setSearch] = useState(false), [tool, setTool] = useState(null);
  useEffect(() => { const f = () => { setRoute(read()); window.scrollTo(0, 0); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  const go = useCallback((page, id, tab) => { setMenu(false); location.hash = "/" + [page, id, tab].filter(Boolean).map(encodeURIComponent).join("/"); }, []);
  const reload = useCallback(async (...keys) => {
    const out = {};
    for (const k of keys) try { out[k] = await LOADERS[k](); } catch (e) { toast(e.message); out[k] = ["settings", "prefs"].includes(k) ? {} : k === "brand" ? null : []; }
    setData((d) => ({ ...d, ...out }));
  }, [toast]);
  useEffect(() => {
    Promise.all(Object.entries(LOADERS).map(async ([k, f]) => { try { return [k, await f()]; } catch (e) { toast(e.message); return [k, ["settings", "prefs"].includes(k) ? {} : k === "brand" ? null : []]; } }))
      .then((rows) => setData(Object.fromEntries(rows)));
  }, [toast]);

  // Cambios del editor de MASTER: nombres, ocultar y herramientas nuevas.
  const nav = useMemo(() => {
    const rows = new Map((data?.ui || []).map((r) => [r.key, r]));
    const groups = NAV.map(([g, items]) => [g, items.map(([k, t, I]) => [k, rows.get(k)?.label || t, I]).filter(([k]) => k === "dashboard" || k === "settings" || !rows.get(k)?.hidden)]);
    const extra = (data?.ui || []).filter((r) => r.kind !== "base" && !r.hidden).sort((a, b) => a.sort - b.sort);
    return { groups, extra };
  }, [data?.ui]);

  if (!data) return <div className="splash"><Emblem size={72} /><p>Cargando tu empresa…</p></div>;
  const app = { me, profile, org: me.org, ...data, go, reload, toast };
  const Page = PAGES[route.page];
  const title = nav.groups.flatMap((g) => g[1]).find(([k]) => k === route.page)?.[1] || "";
  return (
    <Ctx.Provider value={app}>
      <div className="shell">
        <aside className={menu ? "side open" : "side"}>
          <button className="brand" onClick={() => go("dashboard")}><Emblem size={40} /><span><b>SPECULA</b><small>BUSINESS</small></span></button>
          <nav>{nav.groups.map(([g, items]) => <div key={g}><h3>{g}</h3>{items.map(([k, t, Icon]) => <button key={k} className={route.page === k ? "on" : ""} onClick={() => go(k)}><Icon size={17} />{t}</button>)}</div>)}
            {nav.extra.length > 0 && <div><h3>HERRAMIENTAS</h3>{nav.extra.map((r) => <button key={r.key} onClick={() => { setMenu(false); setTool(r); }}><Plus size={17} />{r.label || "Herramienta"}</button>)}</div>}
          </nav>
          <div className="who"><div><b>{me.member.full_name}</b><small>{me.org.name}</small></div><button aria-label="Cerrar sesión" onClick={onSignOut}><LogOut size={17} /></button></div>
        </aside>
        {menu && <div className="shade" onClick={() => setMenu(false)} />}
        <div className="content">
          <div className="top"><button className="icon menu-btn" aria-label="Menú" onClick={() => setMenu(true)}><Menu size={20} /></button><span className="top-title">{title}</span>
            <button className="searchbar" onClick={() => setSearch(true)}><Search size={16} /><span>Buscar cliente, factura, equipo…</span></button></div>
          {!me.sub.valid && <div className="warn">La suscripción no está vigente: puedes consultar, pero no guardar.</div>}
          <main><Page key={route.page + (route.id || "")} id={route.id} tab={route.tab} /></main>
        </div>
      </div>
      {search && <GlobalSearch app={app} onClose={() => setSearch(false)} />}
      {tool && <CustomTool tool={tool} onClose={() => setTool(null)} toast={toast} />}
    </Ctx.Provider>
  );
}

function CustomTool({ tool, onClose, toast }) {
  const c = tool.content || {}, [v, setV] = useState({});
  const url = /^https:\/\//i.test(c.url || "") ? c.url : null;
  return (
    <Modal title={tool.label || "Herramienta"} onClose={onClose}>
      {c.text && <p className="pre">{c.text}</p>}
      {url && <p><a href={url} target="_blank" rel="noreferrer noopener">Abrir enlace</a></p>}
      {tool.kind === "formulario" && <form onSubmit={async (e) => { e.preventDefault(); const { error } = await supabase.from("sp_form_responses").insert({ tool: tool.key, data: v }); toast(error ? explain(error.message) : "Enviado."); if (!error) onClose(); }}>
        <Fields value={v} onChange={setV} fields={(c.fields || []).map((f) => { const label = typeof f === "string" ? f : f.label; return { k: label, label, wide: true }; })} />
        <div className="modal-actions"><button className="btn gold">Enviar</button></div></form>}
    </Modal>
  );
}

// Búsqueda en todo: clientes, proveedores, instalaciones, equipos, documentos y presupuestos.
function GlobalSearch({ app, onClose }) {
  const [q, setQ] = useState(""), [more, setMore] = useState([]);
  useEffect(() => {
    Promise.all([list("sp_elements", {}, "identifier", true), list("sp_biz_docs"), supabase.rpc("sp_quote_list").then((r) => r.data || [])]).then(([els, docs, quotes]) => {
      setMore([
        ...docs.map((d) => ({ t: `${d.kind} ${d.number || "borrador"}`, s: app.clients.find((c) => c.id === d.client_id)?.name || app.suppliers.find((c) => c.id === d.supplier_id)?.name, go: d.kind === "pedido" ? ["orders", d.id] : ["invoices", d.id] })),
        ...quotes.map((x) => ({ t: `Presupuesto ${x.number}`, s: x.client_name, go: ["quotes", x.id] })),
        ...els.map((e) => ({ t: [e.type, e.identifier, e.serial].filter(Boolean).join(" · "), s: [app.installations.find((i) => i.id === e.installation_id)?.name, e.location].filter(Boolean).join(" · "), go: ["installations", e.installation_id] })),
      ]);
    }).catch((e) => app.toast(e.message));
  }, []);
  const all = [
    ...app.clients.map((c) => ({ t: c.name, s: ["Cliente " + (c.code || ""), c.tax_id, c.phone, c.email].filter(Boolean).join(" · "), go: ["clients", c.id] })),
    ...app.suppliers.map((c) => ({ t: c.name, s: ["Proveedor", c.tax_id].filter(Boolean).join(" · "), go: ["suppliers", c.id] })),
    ...app.installations.map((i) => ({ t: i.name, s: "Instalación · " + (i.address || ""), go: ["installations", i.id] })),
    ...app.team.map((m) => ({ t: m.full_name, s: "Personal", go: ["employees", m.user_id] })),
    ...more,
  ];
  const found = q.trim().length < 2 ? [] : all.filter((x) => norm(x.t + " " + x.s).includes(norm(q))).slice(0, 40);
  return (
    <Modal title="Buscar" onClose={onClose}>
      <input className="big" autoFocus aria-label="Buscar en todo" placeholder="Nombre, CIF, número, equipo, nº de serie…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="results">{found.map((x, i) => <button key={i} onClick={() => { onClose(); app.go(...x.go); }}><b>{x.t}</b><small>{x.s}</small></button>)}
        {q.trim().length >= 2 && !found.length && <p className="empty">Sin resultados.</p>}</div>
    </Modal>
  );
}

function Login({ toast }) {
  const [v, setV] = useState({ email: "", password: "" }), [busy, setBusy] = useState(false);
  return (
    <div className="splash">
      <form className="login" onSubmit={async (e) => { e.preventDefault(); setBusy(true); const { error } = await supabase.auth.signInWithPassword({ email: v.email.trim().toLowerCase(), password: v.password }); setBusy(false); if (error) toast(explain(error.message)); }}>
        <Emblem size={76} /><h1>SPECULA</h1><p className="eyebrow">BUSINESS · ACCESO DE EMPRESA</p>
        <Fields value={v} onChange={setV} fields={[{ k: "email", label: "Correo", type: "email", required: true, wide: true }, { k: "password", label: "Contraseña", type: "password", required: true, wide: true }]} />
        <button className="btn gold wide" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
        <small>Usa la misma cuenta que en Specula Comercial.</small>
      </form>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(undefined), [state, setState] = useState(null), [msg, setMsg] = useState("");
  const timer = useRef();
  const toast = useCallback((m) => { setMsg(m); clearTimeout(timer.current); timer.current = setTimeout(() => setMsg(""), 5000); }, []);
  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const userId = session?.user?.id;
  const verify = useCallback(async () => {
    try {
      if ((await rpc("sp_version")) < 12) throw new Error("La base de datos no está actualizada: ejecuta ACTUALIZAR.sql en Supabase.");
      const me = await rpc("sp_me");
      if (!me.member) return setState({ error: "Esta cuenta aún no pertenece a ninguna empresa. Créala primero en Specula Comercial." });
      if (!me.member.active) return setState({ error: "Tu acceso está desactivado. Habla con el responsable de tu empresa." });
      const profile = await rpc("sp_profile");
      if (!profile?.office) return setState({ error: "Business es para la oficina. El responsable puede darte acceso desde «Personal y técnicos»." });
      if (!me.caps.includes("business.core")) return setState({ error: "Tu empresa no tiene Business activado. Contacta con soporte de SPECULA." });
      setState({ me, profile });
    } catch (e) { setState((s) => (s?.me ? s : { error: e.message })); }
  }, []);
  useEffect(() => {
    setState(null);
    if (!userId) return;
    verify();
    const id = setInterval(verify, 60000), focus = () => document.visibilityState === "visible" && verify();
    document.addEventListener("visibilitychange", focus);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", focus); };
  }, [userId, verify]);
  const out = () => supabase.auth.signOut();

  let view;
  if (!configured) view = <div className="splash"><Emblem size={72} /><p>Falta configurar la conexión: revisa el archivo .env.local (o las variables en Netlify).</p></div>;
  else if (session === null) view = <Login toast={toast} />;
  else if (!state) view = <div className="splash"><Emblem size={72} /><p>Comprobando tu acceso…</p></div>;
  else if (state.error) view = <div className="splash"><Emblem size={72} /><p>{state.error}</p><div className="actions"><Btn gold onClick={verify}>Volver a comprobar</Btn><Btn onClick={out}>Cerrar sesión</Btn></div></div>;
  else view = <Workspace key={userId} me={state.me} profile={state.profile} toast={toast} onSignOut={out} />;
  return <>{view}{msg && <div className="toast" role="status">{msg}<button aria-label="Cerrar aviso" onClick={() => setMsg("")}><X size={14} /></button></div>}</>;
}
