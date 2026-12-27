import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, Archive, ArrowDownRight, ArrowUpRight, BarChart3, BriefcaseBusiness,
  Building2, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft,
  CircleAlert, CreditCard, Database, Download, FileText, LayoutDashboard,
  Menu, MessageSquare, Package, Pencil, Plus, Receipt, Search, Settings,
  ShieldCheck, Sparkles, Trash2, Truck, UserRound, Users, Wallet, Wrench, X
} from "lucide-react";
import "./App.css";

/**
 * SPECULA BUSINESS 3.0
 * Aplicación principal y capa de presentación.
 *
 * IMPORTANTE:
 * Esta versión conserva persistencia local como modo de trabajo inicial.
 * localStorage NO proporciona aislamiento multiempresa ni seguridad.
 * La autorización y el aislamiento reales deben imponerse en Supabase/RLS
 * y en funciones backend. No guardar secretos en este archivo.
 */

const STORAGE_KEY = "specula-business-v04";
const SCHEMA_VERSION = 3;

const NAVIGATION = [
  { title: "GENERAL", items: [
    { id: "dashboard", label: "Panel general", icon: LayoutDashboard },
    { id: "calendar", label: "Agenda", icon: CalendarDays }
  ]},
  { title: "GESTIÓN EMPRESARIAL", items: [
    { id: "clients", label: "Clientes", icon: Users },
    { id: "suppliers", label: "Proveedores", icon: Truck },
    { id: "invoices", label: "Facturación", icon: Receipt },
    { id: "quotes", label: "Presupuestos", icon: FileText },
    { id: "accounting", label: "Contabilidad", icon: BarChart3 },
    { id: "finance", label: "Tesorería", icon: Wallet },
    { id: "expenses", label: "Gastos e ingresos", icon: CreditCard }
  ]},
  { title: "OPERACIONES", items: [
    { id: "jobs", label: "Trabajos", icon: BriefcaseBusiness },
    { id: "employees", label: "Personal y técnicos", icon: UserRound },
    { id: "inventory", label: "Almacén", icon: Package },
    { id: "vehicles", label: "Vehículos", icon: Truck },
    { id: "documents", label: "Documentación", icon: Archive }
  ]},
  { title: "CONTROL", items: [
    { id: "reports", label: "Informes", icon: Activity },
    { id: "incidents", label: "Urgencias e incidencias", icon: CircleAlert },
    { id: "community", label: "Comunicación interna", icon: MessageSquare },
    { id: "ai", label: "SPECULA AI", icon: Sparkles, special: true },
    { id: "settings", label: "Configuración", icon: Settings }
  ]}
];

const COLLECTIONS = [
  "clients", "suppliers", "invoices", "quotes", "jobs", "employees",
  "expenses", "inventory", "incidents", "documents", "vehicles",
  "calendar", "messages"
];

const MODULE_INFO = {
  clients: { title: "Clientes", subtitle: "Fichas maestras, datos fiscales y actividad relacionada." },
  suppliers: { title: "Proveedores", subtitle: "Directorio de proveedores, contactos y compras." },
  invoices: { title: "Facturación", subtitle: "Facturas emitidas, vencimientos y cobros." },
  quotes: { title: "Presupuestos", subtitle: "Propuestas económicas y seguimiento comercial." },
  jobs: { title: "Trabajos y expedientes", subtitle: "Instalaciones, mantenimientos y reparaciones." },
  employees: { title: "Personal y técnicos", subtitle: "Equipo humano, puestos y asignaciones." },
  expenses: { title: "Gastos e ingresos", subtitle: "Movimientos económicos y clasificación." },
  inventory: { title: "Almacén", subtitle: "Productos, materiales, existencias y referencias." },
  incidents: { title: "Urgencias e incidencias", subtitle: "Prioridades, responsables y resolución." },
  documents: { title: "Documentación", subtitle: "Archivo documental y referencias empresariales." },
  vehicles: { title: "Vehículos", subtitle: "Flota, identificación y disponibilidad." },
  calendar: { title: "Agenda", subtitle: "Planificación de actividades y vencimientos." },
  messages: { title: "Comunicación interna", subtitle: "Comunicaciones y avisos del equipo." }
};

const FIELDS = {
  clients: [
    ["name", "Nombre o razón social", "text", true],
    ["taxId", "CIF / NIF", "text"],
    ["contact", "Persona de contacto", "text"],
    ["email", "Correo electrónico", "email"],
    ["phone", "Teléfono", "tel"],
    ["address", "Dirección", "text"],
    ["city", "Localidad", "text"],
    ["postalCode", "Código postal", "text"],
    ["notes", "Observaciones", "textarea"]
  ],
  suppliers: [
    ["name", "Nombre o razón social", "text", true],
    ["taxId", "CIF / NIF", "text"],
    ["contact", "Persona de contacto", "text"],
    ["email", "Correo electrónico", "email"],
    ["phone", "Teléfono", "tel"],
    ["address", "Dirección", "text"],
    ["notes", "Observaciones", "textarea"]
  ],
  invoices: [
    ["clientId", "Cliente", "client", true],
    ["date", "Fecha de emisión", "date", true],
    ["dueDate", "Fecha de vencimiento", "date"],
    ["amount", "Base imponible (€)", "number", true],
    ["vatRate", "IVA (%)", "number"],
    ["status", "Estado", "select", true, ["Borrador", "Emitida", "Pendiente", "Cobrada", "Vencida", "Anulada"]],
    ["description", "Concepto", "textarea"]
  ],
  quotes: [
    ["clientId", "Cliente", "client", true],
    ["date", "Fecha", "date", true],
    ["validUntil", "Válido hasta", "date"],
    ["amount", "Base imponible (€)", "number", true],
    ["vatRate", "IVA (%)", "number"],
    ["status", "Estado", "select", true, ["Borrador", "Enviada", "Aceptada", "Rechazada", "Caducada"]],
    ["description", "Descripción", "textarea"]
  ],
  jobs: [
    ["clientId", "Cliente", "client", true],
    ["title", "Descripción del trabajo", "text", true],
    ["date", "Fecha prevista", "date", true],
    ["assignedTo", "Técnico responsable", "text"],
    ["status", "Estado", "select", true, ["Pendiente", "Planificado", "En curso", "Finalizado", "Cancelado"]],
    ["description", "Detalles", "textarea"]
  ],
  employees: [
    ["name", "Nombre completo", "text", true],
    ["role", "Puesto", "text"],
    ["email", "Correo electrónico", "email"],
    ["phone", "Teléfono", "tel"],
    ["status", "Estado", "select", false, ["Activo", "Inactivo"]]
  ],
  expenses: [
    ["kind", "Tipo", "select", true, ["Gasto", "Ingreso"]],
    ["description", "Concepto", "text", true],
    ["category", "Categoría", "text"],
    ["date", "Fecha", "date", true],
    ["amount", "Importe (€)", "number", true],
    ["status", "Estado", "select", true, ["Pendiente", "Pagado", "Cobrado"]]
  ],
  inventory: [
    ["name", "Producto o material", "text", true],
    ["reference", "Referencia", "text"],
    ["quantity", "Cantidad", "number", true],
    ["unit", "Unidad", "text"],
    ["price", "Precio unitario (€)", "number"],
    ["minimumStock", "Stock mínimo", "number"]
  ],
  incidents: [
    ["title", "Descripción", "text", true],
    ["priority", "Prioridad", "select", true, ["Baja", "Media", "Alta", "Urgente"]],
    ["responsible", "Responsable", "text"],
    ["date", "Fecha", "date", true],
    ["status", "Estado", "select", true, ["Pendiente", "En curso", "Resuelta", "Cerrada"]],
    ["description", "Detalles", "textarea"]
  ],
  documents: [
    ["name", "Nombre del documento", "text", true],
    ["category", "Categoría", "text"],
    ["date", "Fecha", "date"],
    ["reference", "Referencia", "text"],
    ["notes", "Observaciones", "textarea"]
  ],
  vehicles: [
    ["name", "Vehículo", "text", true],
    ["registration", "Matrícula", "text", true],
    ["assignedTo", "Asignado a", "text"],
    ["kilometres", "Kilómetros", "number"],
    ["status", "Estado", "select", true, ["Disponible", "Asignado", "En mantenimiento", "Baja"]]
  ],
  calendar: [
    ["title", "Actividad", "text", true],
    ["date", "Fecha", "date", true],
    ["time", "Hora", "time"],
    ["responsible", "Responsable", "text"],
    ["status", "Estado", "select", true, ["Pendiente", "Realizada", "Cancelada"]],
    ["description", "Detalles", "textarea"]
  ],
  messages: [
    ["title", "Asunto", "text", true],
    ["recipient", "Destinatario / equipo", "text"],
    ["date", "Fecha", "date", true],
    ["status", "Estado", "select", true, ["Borrador", "Enviado", "Archivado"]],
    ["description", "Mensaje", "textarea", true]
  ]
};

const COUNTER_PREFIX = {
  clients: ["clients", "CLI"], invoices: ["invoices", "FAC"],
  quotes: ["quotes", "PRE"], jobs: ["jobs", "TRA"],
  incidents: ["incidents", "INC"], documents: ["documents", "DOC"]
};

function today() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function uid() {
  return globalThis.crypto?.randomUUID?.() ||
    `sp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function money(value, currency = "EUR") {
  return Number(value || 0).toLocaleString("es-ES", {
    style: "currency", currency
  });
}

function dateLabel(value) {
  if (!value) return "—";
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? "—" : parsed.toLocaleDateString("es-ES");
}

function initialData() {
  return {
    schemaVersion: SCHEMA_VERSION,
    companyId: null,
    settings: {
      companyName: "", taxId: "", address: "", phone: "", email: "",
      currency: "EUR", vatDefault: 21, demoMode: false
    },
    counters: {
      clients: 1, invoices: 1, quotes: 1, jobs: 1,
      incidents: 1, documents: 1
    },
    ...Object.fromEntries(COLLECTIONS.map(key => [key, []])),
    activity: [],
    auditLog: []
  };
}

function normalizeData(raw) {
  const base = initialData();
  const source = raw && typeof raw === "object" ? raw : {};
  const normalized = {
    ...base,
    ...source,
    settings: { ...base.settings, ...(source.settings || {}) },
    counters: { ...base.counters, ...(source.counters || {}) }
  };

  COLLECTIONS.forEach(key => {
    normalized[key] = Array.isArray(source[key]) ? source[key] : [];
  });
  normalized.activity = Array.isArray(source.activity) ? source.activity : [];
  normalized.auditLog = Array.isArray(source.auditLog) ? source.auditLog : [];
  normalized.schemaVersion = SCHEMA_VERSION;
  return normalized;
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeData(JSON.parse(raw)) : initialData();
  } catch (error) {
    console.error("SPECULA: no se pudo leer el almacenamiento local.", error);
    return initialData();
  }
}

function nextNumber(data, type) {
  const config = COUNTER_PREFIX[type];
  if (!config) return null;
  const [counter, prefix] = config;
  const number = Number(data.counters[counter] || 1);
  data.counters[counter] = number + 1;
  return `${prefix}-${String(number).padStart(6, "0")}`;
}

function clientName(data, id) {
  return data.clients.find(item => item.id === id)?.name || "Cliente no disponible";
}

function recordLabel(type, record) {
  return record.name || record.title || record.description || record.number || "Registro";
}

function App() {
  const [data, setData] = useState(loadData);
  const [active, setActive] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState("success");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error("SPECULA: error guardando datos locales.", error);
      setNoticeType("error");
      setNotice("No se pudieron guardar los datos. Comprueba el espacio disponible.");
    }
  }, [data]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const notify = useCallback((message, type = "success") => {
    setNoticeType(type);
    setNotice(message);
  }, []);

  const updateData = useCallback((mutator) => {
    setData(previous => {
      const next = structuredClone(previous);
      mutator(next);
      return next;
    });
  }, []);

  const addActivity = (target, action, label) => {
    const timestamp = new Date().toISOString();
    target.activity.unshift({
      id: uid(), text: `${action}: ${label}`, date: timestamp
    });
    target.auditLog.unshift({
      id: uid(), entity: label, action, module: active,
      timestamp, actor: "Usuario de la sesión local"
    });
    target.activity = target.activity.slice(0, 150);
    target.auditLog = target.auditLog.slice(0, 500);
  };

  function addRecord(type, values) {
    if (!COLLECTIONS.includes(type)) return;
    updateData(next => {
      const record = {
        id: uid(),
        ...values,
        createdAt: new Date().toISOString(),
        updatedAt: null
      };
      const number = nextNumber(next, type);
      if (number) record.number = number;
      if (type === "clients") record.clientNumber = number;
      next[type].unshift(record);
      addActivity(next, "Creado", recordLabel(type, record));
    });
    setModal(null);
    notify("Registro creado correctamente.");
  }

  function saveEdit(type, values, id) {
    updateData(next => {
      const existing = next[type].find(item => item.id === id);
      if (!existing) return;
      const updated = { ...existing, ...values, updatedAt: new Date().toISOString() };
      next[type] = next[type].map(item => item.id === id ? updated : item);
      addActivity(next, "Modificado", recordLabel(type, updated));
    });
    setModal(null);
    notify("Cambios guardados correctamente.");
  }

  function deleteRecord(type, id) {
    const record = data[type]?.find(item => item.id === id);
    if (!record) return;
    const linked = type === "clients"
      ? ["invoices", "quotes", "jobs"].some(collection =>
          data[collection].some(item => item.clientId === id))
      : false;

    const warning = linked
      ? "Este cliente tiene documentos o trabajos relacionados. Se conservarán los registros relacionados, pero el vínculo dejará de mostrar su ficha. ¿Deseas continuar?"
      : "¿Seguro que deseas eliminar este registro? Esta acción no se puede deshacer.";
    if (!window.confirm(warning)) return;

    updateData(next => {
      next[type] = next[type].filter(item => item.id !== id);
      addActivity(next, "Eliminado", recordLabel(type, record));
    });
    notify("Registro eliminado.");
  }

  function saveSettings(values) {
    updateData(next => {
      next.settings = { ...next.settings, ...values };
      addActivity(next, "Actualizada", "Configuración empresarial");
    });
    notify("Configuración guardada.");
  }

  function exportBackup() {
    const backup = {
      application: "SPECULA BUSINESS",
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `SPECULA_BUSINESS_BACKUP_${today()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify("Copia de seguridad descargada.");
  }

  function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        const importedData = parsed?.data || parsed;
        if (!importedData || typeof importedData !== "object" ||
            !importedData.counters || !COLLECTIONS.every(key =>
              importedData[key] === undefined || Array.isArray(importedData[key]))) {
          throw new Error("Estructura de copia no válida");
        }
        if (!window.confirm("La restauración sustituirá los datos locales actuales. ¿Deseas continuar?")) return;
        setData(normalizeData(importedData));
        notify("Copia restaurada correctamente.");
      } catch (error) {
        console.error(error);
        notify("El archivo no es una copia válida de SPECULA BUSINESS.", "error");
      } finally {
        event.target.value = "";
      }
    };
    reader.onerror = () => {
      notify("No se pudo leer el archivo seleccionado.", "error");
      event.target.value = "";
    };
    reader.readAsText(file);
  }

  const navItem = NAVIGATION.flatMap(group => group.items).find(item => item.id === active);
  const term = search.trim().toLocaleLowerCase("es");
  const filteredClients = useMemo(() => {
    if (!term) return data.clients;
    return data.clients.filter(client =>
      [client.clientNumber, client.name, client.taxId, client.email, client.phone, client.city]
        .some(value => String(value || "").toLocaleLowerCase("es").includes(term))
    );
  }, [data.clients, term]);

  const filteredRecords = useMemo(() => {
    if (!COLLECTIONS.includes(active) || !term) return data[active] || [];
    return (data[active] || []).filter(record =>
      Object.values(record).some(value =>
        String(value ?? "").toLocaleLowerCase("es").includes(term)
      )
    );
  }, [active, data, term]);

  const moduleType = active === "community" ? "messages" : active;
  const showRecordModule = ["suppliers", "invoices", "quotes", "jobs", "employees",
    "expenses", "inventory", "incidents", "documents", "vehicles", "calendar", "messages"]
    .includes(moduleType);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "" : "sidebar-collapsed"}`}>
        <div className="brand">
          <div className="brand-mark">V</div>
          {sidebarOpen && <div className="brand-copy"><strong>SPECULA</strong><span>BUSINESS</span></div>}
          <button className="sidebar-toggle" onClick={() => setSidebarOpen(value => !value)} aria-label="Contraer menú">
            {sidebarOpen ? <ChevronLeft size={18} /> : <Menu size={19} />}
          </button>
        </div>

        {sidebarOpen && (
          <div className="company-switch">
            <div className="company-avatar"><Building2 size={18} /></div>
            <div className="company-copy">
              <strong>{data.settings.companyName || "Mi empresa"}</strong>
              <span>Espacio empresarial local</span>
            </div>
            <ChevronDown size={15} />
          </div>
        )}

        <nav className="main-navigation">
          {NAVIGATION.map(group => (
            <div className="nav-group" key={group.title}>
              {sidebarOpen && <div className="nav-heading">{group.title}</div>}
              {group.items.map(item => {
                const Icon = item.icon;
                return (
                  <button key={item.id} title={!sidebarOpen ? item.label : undefined}
                    className={`nav-item ${active === item.id ? "active" : ""} ${item.special ? "nav-ai" : ""}`}
                    onClick={() => { setActive(item.id); setSearch(""); }}>
                    <Icon size={19} />
                    {sidebarOpen && <span>{item.label}</span>}
                    {sidebarOpen && item.special && <Sparkles size={14} className="nav-sparkle" />}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          {sidebarOpen && <div className="master-status"><span className="status-online" /> Almacenamiento local activo</div>}
          <div className="user-profile">
            <div className="user-avatar">SB</div>
            {sidebarOpen && <div className="user-copy"><strong>SPECULA BUSINESS</strong><span>Sesión local</span></div>}
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <div className="breadcrumb">SPECULA <span>/</span><strong>{navItem?.label || "Panel general"}</strong></div>
          </div>
          <div className="topbar-actions">
            <div className="search-box">
              <Search size={16} />
              <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar en el módulo..." />
            </div>
            <div className="topbar-date"><CalendarDays size={16} /> {new Date().toLocaleDateString("es-ES")}</div>
          </div>
        </header>

        <div className="page-content">
          {active === "dashboard" && <Dashboard data={data} onNavigate={setActive} />}
          {active === "clients" && (
            <ClientsModule clients={filteredClients} data={data}
              onAdd={() => setModal({ type: "clients" })}
              onEdit={record => setModal({ type: "clients", record })}
              onDelete={id => deleteRecord("clients", id)}
              onNavigate={setActive} />
          )}
          {showRecordModule && (
            <RecordsModule type={moduleType} data={data}
              records={moduleType === active ? filteredRecords : data[moduleType]}
              onAdd={() => setModal({ type: moduleType })}
              onEdit={record => setModal({ type: moduleType, record })}
              onDelete={id => deleteRecord(moduleType, id)} />
          )}
          {active === "settings" && (
            <SettingsModule settings={data.settings} onSave={saveSettings}
              onExport={exportBackup} onImport={importBackup} />
          )}
          {active === "accounting" && <AccountingModule data={data} />}
          {active === "finance" && <FinanceModule data={data} />}
          {active === "reports" && <ReportsModule data={data} />}
          {active === "vehicles-old" && <RecordsModule type="vehicles" data={data} records={data.vehicles} />}
          {active === "ai" && <AIWorkspace data={data} />}
        </div>

        <footer className="app-footer">
          <span>SPECULA BUSINESS · VERSIÓN 3.0</span>
          <span>PLATAFORMA DE GESTIÓN EMPRESARIAL</span>
        </footer>
      </main>

      {modal && (
        <RecordModal type={modal.type} record={modal.record} clients={data.clients}
          onClose={() => setModal(null)}
          onSave={values => modal.record
            ? saveEdit(modal.type, values, modal.record.id)
            : addRecord(modal.type, values)} />
      )}

      {notice && <div className={`toast-message ${noticeType === "error" ? "toast-error" : ""}`}>
        {noticeType === "error" ? <CircleAlert size={17} /> : <CheckCircle2 size={17} />} {notice}
      </div>}
    </div>
  );
}

function Dashboard({ data, onNavigate }) {
  const pendingInvoices = data.invoices.filter(item => !["Cobrada", "Anulada"].includes(item.status));
  const cards = [
    { label: "CLIENTES", value: data.clients.length, icon: Users, destination: "clients" },
    { label: "FACTURAS", value: data.invoices.length, icon: Receipt, destination: "invoices" },
    { label: "PRESUPUESTOS", value: data.quotes.length, icon: FileText, destination: "quotes" },
    { label: "TRABAJOS", value: data.jobs.length, icon: Wrench, destination: "jobs" }
  ];
  return (
    <div className="dashboard">
      <section className="welcome-section">
        <div>
          <div className="eyebrow"><span className="gold-line" /> BUSINESS MANAGEMENT SYSTEM</div>
          <h1>Tu empresa.<br />Bajo control.</h1>
          <p>Un espacio centralizado para gestionar, analizar y organizar tu actividad.</p>
        </div>
        <div className="hero-emblem"><div className="hero-mark">V</div><span>SPECULA BUSINESS</span></div>
      </section>
      <div className="section-heading">
        <div><div className="eyebrow">01 — RESUMEN GENERAL</div><h2>Estado de tu empresa</h2></div>
        <span className="local-label"><Database size={14} /> DATOS LOCALES</span>
      </div>
      <section className="dashboard-grid">
        {cards.map((card, index) => {
          const Icon = card.icon;
          return <button className="dashboard-card" key={card.label} onClick={() => onNavigate(card.destination)}>
            <div className="card-top"><span className="card-label">{card.label}</span><Icon size={19} /></div>
            <div className="metric-number">{card.value}</div>
            <div className="card-footer">REGISTROS GUARDADOS <span>0{index + 1}</span></div>
          </button>;
        })}
      </section>
      <section className="dashboard-lower">
        <div className="panel-card">
          <div className="panel-heading"><div><div className="eyebrow">02 — ACTIVIDAD</div><h2>Actividad reciente</h2></div><Activity size={19} /></div>
          {data.activity.length ? data.activity.slice(0, 7).map(item => (
            <div className="activity-row" key={item.id}><span className="activity-dot" /><span>{item.text}</span><time>{new Date(item.date).toLocaleDateString("es-ES")}</time></div>
          )) : <EmptyState text="Todavía no hay actividad registrada." />}
        </div>
        <div className="panel-card">
          <div className="eyebrow">03 — PUNTOS DE CONTROL</div><h2>Seguimiento</h2>
          <div className="control-row"><span>Facturas pendientes</span><strong>{pendingInvoices.length}</strong></div>
          <div className="control-row"><span>Presupuestos aceptados</span><strong>{data.quotes.filter(x => x.status === "Aceptada").length}</strong></div>
          <div className="control-row"><span>Trabajos en curso</span><strong>{data.jobs.filter(x => x.status === "En curso").length}</strong></div>
          <div className="control-row"><span>Incidencias urgentes</span><strong>{data.incidents.filter(x => x.priority === "Urgente" && x.status !== "Resuelta").length}</strong></div>
        </div>
      </section>
      <section className="ai-banner">
        <div className="ai-banner-copy">
          <div className="eyebrow"><Sparkles size={14} /> INTELIGENCIA EMPRESARIAL</div>
          <h3>Tu empresa.<br />Una nueva perspectiva.</h3>
          <p>Asistencia empresarial preparada para conectarse a un servicio de IA mediante backend seguro.</p>
          <button className="gold-button" onClick={() => onNavigate("ai")}>Abrir SPECULA AI <Sparkles size={16} /></button>
        </div>
        <div className="ai-orb"><Sparkles size={48} /></div>
      </section>
    </div>
  );
}

function ClientsModule({ clients, data, onAdd, onEdit, onDelete, onNavigate }) {
  return (
    <section className="module-workspace">
      <ModuleHeader eyebrow="01 — RELACIÓN CON CLIENTES" title="Directorio de clientes"
        subtitle="Fichas maestras, datos fiscales e identificación permanente."
        action="Nuevo cliente" onAction={onAdd} />
      <div className="table-card">
        <div className="table-topline"><span>{clients.length} clientes registrados</span><span className="local-label"><Database size={13} /> REGISTRO LOCAL</span></div>
        <div className="table-scroll">
          <table><thead><tr><th>NÚMERO</th><th>CLIENTE</th><th>CIF / NIF</th><th>CONTACTO</th><th>TELÉFONO</th><th>ACTIVIDAD</th><th>ACCIONES</th></tr></thead>
            <tbody>{clients.map(client => {
              const relatedInvoices = data.invoices.filter(x => x.clientId === client.id).length;
              const relatedQuotes = data.quotes.filter(x => x.clientId === client.id).length;
              const relatedJobs = data.jobs.filter(x => x.clientId === client.id).length;
              return <tr key={client.id}>
                <td><strong className="record-number">{client.clientNumber || "—"}</strong></td>
                <td><strong>{client.name}</strong><small>{client.email || "Sin correo"}</small></td>
                <td>{client.taxId || "—"}</td><td>{client.contact || "—"}</td><td>{client.phone || "—"}</td>
                <td><button className="text-action" onClick={() => onNavigate("invoices")}>{relatedInvoices} fac. · {relatedQuotes} pres. · {relatedJobs} trab.</button></td>
                <td><ActionButtons onEdit={() => onEdit(client)} onDelete={() => onDelete(client.id)} /></td>
              </tr>;
            })}</tbody>
          </table>
          {!clients.length && <EmptyState text="No hay clientes todavía. Crea la primera ficha para comenzar." />}
        </div>
      </div>
      <div className="info-note"><ShieldCheck size={18} /><span>La ficha centraliza las relaciones comerciales. Los documentos conservan su propio historial y no deben eliminarse al modificar los datos del cliente.</span></div>
    </section>
  );
}

function RecordsModule({ type, data, records, onAdd, onEdit, onDelete }) {
  const info = MODULE_INFO[type] || { title: type, subtitle: "" };
  const columns = {
    suppliers: ["name", "taxId", "phone", "email"],
    invoices: ["number", "clientId", "date", "dueDate", "amount", "status"],
    quotes: ["number", "clientId", "date", "validUntil", "amount", "status"],
    jobs: ["number", "clientId", "title", "date", "assignedTo", "status"],
    employees: ["name", "role", "email", "phone", "status"],
    expenses: ["kind", "description", "category", "date", "amount", "status"],
    inventory: ["name", "reference", "quantity", "unit", "price"],
    incidents: ["number", "title", "priority", "responsible", "date", "status"],
    documents: ["number", "name", "category", "date", "reference"],
    vehicles: ["name", "registration", "assignedTo", "kilometres", "status"],
    calendar: ["title", "date", "time", "responsible", "status"],
    messages: ["title", "recipient", "date", "status"]
  };
  const labels = {
    number: "Número", name: "Nombre", clientId: "Cliente", date: "Fecha",
    dueDate: "Vencimiento", validUntil: "Validez", amount: "Base imponible",
    status: "Estado", taxId: "CIF / NIF", phone: "Teléfono", email: "Correo",
    title: "Descripción", role: "Puesto", description: "Concepto", category: "Categoría",
    reference: "Referencia", quantity: "Cantidad", unit: "Unidad", price: "Precio",
    priority: "Prioridad", responsible: "Responsable", assignedTo: "Asignado a",
    kind: "Tipo", registration: "Matrícula", kilometres: "Kilómetros", time: "Hora",
    recipient: "Destinatario"
  };
  function display(record, key) {
    if (key === "clientId") return clientName(data, record.clientId);
    if (["amount", "price"].includes(key)) return money(record[key]);
    if (["date", "dueDate", "validUntil"].includes(key)) return dateLabel(record[key]);
    return record[key] ?? "—";
  }
  return <section className="module-workspace">
    <ModuleHeader eyebrow="02 — GESTIÓN EMPRESARIAL" title={info.title} subtitle={info.subtitle}
      action="Nuevo registro" onAction={onAdd} />
    <div className="table-card">
      <div className="table-topline"><span>{records.length} registros</span><span className="local-label"><Database size={13} /> DATOS LOCALES</span></div>
      <div className="table-scroll">
        <table><thead><tr>{(columns[type] || []).map(key => <th key={key}>{labels[key] || key}</th>)}<th>ACCIONES</th></tr></thead>
          <tbody>{records.map(record => <tr key={record.id}>
            {(columns[type] || []).map(key => <td key={key}>{display(record, key)}</td>)}
            <td><ActionButtons onEdit={() => onEdit(record)} onDelete={() => onDelete(record.id)} /></td>
          </tr>)}</tbody>
        </table>
        {!records.length && <EmptyState text={`Todavía no hay registros en ${info.title.toLowerCase()}.`} />}
      </div>
    </div>
  </section>;
}

function RecordModal({ type, record, clients, onClose, onSave }) {
  const fields = FIELDS[type] || [];
  const [values, setValues] = useState(() => {
    const initial = { ...(record || {}) };
    fields.forEach(([key]) => {
      if (initial[key] === undefined) initial[key] = key === "date" ? today() : "";
    });
    return initial;
  });
  const [error, setError] = useState("");

  function change(key, value) {
    setValues(previous => ({ ...previous, [key]: value }));
  }
  function submit(event) {
    event.preventDefault();
    const missing = fields.find(([key, label, kind, required]) =>
      required && !String(values[key] ?? "").trim()
    );
    if (missing) {
      setError(`El campo «${missing[1]}» es obligatorio.`);
      return;
    }
    if (["invoices", "quotes"].includes(type) && !clients.some(c => c.id === values.clientId)) {
      setError("Selecciona un cliente válido.");
      return;
    }
    if (["amount", "quantity", "price", "vatRate", "minimumStock", "kilometres"].some(key =>
      values[key] !== "" && values[key] !== undefined && Number(values[key]) < 0
    )) {
      setError("Los importes y cantidades no pueden ser negativos.");
      return;
    }
    const clean = { ...values };
    fields.forEach(([key, , kind]) => {
      if (kind === "number" && clean[key] !== "") clean[key] = Number(clean[key]);
    });
    onSave(clean);
  }

  return <div className="modal-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <form className="record-modal" onSubmit={submit}>
      <div className="modal-header"><div><div className="eyebrow">SPECULA BUSINESS</div><h2>{record ? "Editar registro" : `Nuevo registro · ${MODULE_INFO[type]?.title || type}`}</h2></div>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar"><X size={20} /></button></div>
      <div className="modal-fields">
        {fields.map(([key, label, kind, required, options]) => <label className="field" key={key}>
          <span>{label}{required && " *"}</span>
          {kind === "textarea" ? <textarea value={values[key] || ""} onChange={event => change(key, event.target.value)} />
            : kind === "select" ? <select required={required} value={values[key] || ""} onChange={event => change(key, event.target.value)}>
              <option value="">Seleccionar</option>{options.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
            : kind === "client" ? <select required={required} value={values[key] || ""} onChange={event => change(key, event.target.value)}>
              <option value="">Seleccionar cliente</option>{clients.map(client => <option key={client.id} value={client.id}>{client.clientNumber || ""} · {client.name}</option>)}
            </select>
            : <input required={required} type={kind} min={kind === "number" ? "0" : undefined}
              step={kind === "number" ? "0.01" : undefined} value={values[key] ?? ""}
              onChange={event => change(key, event.target.value)} />}
        </label>)}
      </div>
      {error && <div className="info-note"><CircleAlert size={17} /><span>{error}</span></div>}
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancelar</button>
        <button type="submit" className="gold-button"><Check size={16} /> Guardar registro</button></div>
    </form>
  </div>;
}

function AccountingModule({ data }) {
  const income = data.invoices.filter(x => x.status === "Cobrada").reduce((sum, x) => sum + Number(x.amount || 0) * (1 + Number(x.vatRate || 0) / 100), 0);
  const expenses = data.expenses.filter(x => x.kind !== "Ingreso" && x.status === "Pagado").reduce((sum, x) => sum + Number(x.amount || 0), 0);
  return <section className="module-workspace">
    <ModuleHeader eyebrow="03 — CONTROL ECONÓMICO" title="Contabilidad" subtitle="Indicadores derivados de los registros introducidos." />
    <div className="dashboard-grid"><MetricCard title="Facturas cobradas (estimación)" value={money(income)} icon={ArrowUpRight} />
      <MetricCard title="Gastos pagados" value={money(expenses)} icon={ArrowDownRight} />
      <MetricCard title="Diferencia registrada" value={money(income - expenses)} icon={Activity} /></div>
    <div className="info-note"><CircleAlert size={18} /><span>Este panel es un resumen de gestión, no contabilidad oficial ni cálculo fiscal. No sustituye libros, conciliación bancaria ni obligaciones tributarias.</span></div>
  </section>;
}

function FinanceModule({ data }) {
  const received = data.invoices.filter(x => x.status === "Cobrada").reduce((s, x) => s + Number(x.amount || 0) * (1 + Number(x.vatRate || 0) / 100), 0);
  const pending = data.invoices.filter(x => ["Emitida", "Pendiente", "Vencida"].includes(x.status)).reduce((s, x) => s + Number(x.amount || 0) * (1 + Number(x.vatRate || 0) / 100), 0);
  const overdue = data.invoices.filter(x => x.status === "Vencida").length;
  return <section className="module-workspace">
    <ModuleHeader eyebrow="04 — TESORERÍA" title="Tesorería" subtitle="Visión de cobros, vencimientos y facturas pendientes." />
    <div className="dashboard-grid"><MetricCard title="Cobrado (estimación)" value={money(received)} icon={CheckCircle2} />
      <MetricCard title="Pendiente de cobro" value={money(pending)} icon={Wallet} />
      <MetricCard title="Facturas vencidas" value={overdue} icon={CircleAlert} /></div>
    <div className="info-note"><Database size={18} /><span>Los importes proceden de las facturas locales. La conciliación bancaria y los cobros parciales se incorporarán en el módulo financiero.</span></div>
  </section>;
}

function ReportsModule({ data }) {
  return <section className="module-workspace">
    <ModuleHeader eyebrow="05 — ANÁLISIS EMPRESARIAL" title="Informes" subtitle="Indicadores construidos a partir de la actividad registrada." />
    <div className="dashboard-grid">
      <MetricCard title="Clientes" value={data.clients.length} icon={Users} />
      <MetricCard title="Facturas" value={data.invoices.length} icon={Receipt} />
      <MetricCard title="Trabajos" value={data.jobs.length} icon={Wrench} />
      <MetricCard title="Incidencias" value={data.incidents.length} icon={CircleAlert} />
      <MetricCard title="Proveedores" value={data.suppliers.length} icon={Truck} />
      <MetricCard title="Documentos" value={data.documents.length} icon={Archive} />
    </div>
  </section>;
}

function AIWorkspace({ data }) {
  return <section className="module-placeholder">
    <div className="placeholder-icon"><Sparkles size={30} /></div>
    <div className="eyebrow">SPECULA INTELLIGENCE</div>
    <h1>SPECULA AI</h1>
    <p>Asistente empresarial con acceso condicionado a los permisos y datos de la empresa activa.</p>
    <div className="development-note"><ShieldCheck size={19} /><div>
      <strong>Conexión segura pendiente</strong>
      <span>El motor deberá ejecutarse en backend. No se introducirán claves de IA en React ni en el navegador.</span>
    </div></div>
    <div className="info-note"><Database size={18} /><span>Contexto local disponible: {data.clients.length} clientes, {data.invoices.length} facturas y {data.jobs.length} trabajos. Estos datos no se envían a ningún servicio.</span></div>
  </section>;
}

function MetricCard({ title, value, icon: Icon }) {
  return <article className="dashboard-card"><div className="card-top"><span className="card-label">{title}</span>{Icon && <Icon size={19} />}</div>
    <div className="metric-number">{value}</div><div className="card-footer">CALCULADO CON DATOS REGISTRADOS</div></article>;
}

function ModuleHeader({ eyebrow, title, subtitle, action, onAction }) {
  return <div className="module-header"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>
    {action && <button className="gold-button" onClick={onAction}><Plus size={17} /> {action}</button>}</div>;
}

function ActionButtons({ onEdit, onDelete }) {
  return <div className="action-buttons"><button title="Editar" onClick={onEdit}><Pencil size={15} /></button>
    <button title="Eliminar" onClick={onDelete}><Trash2 size={15} /></button></div>;
}

function EmptyState({ text }) {
  return <div className="empty-state"><Database size={25} /><p>{text}</p></div>;
}

function SettingsModule({ settings, onSave, onExport, onImport }) {
  const [values, setValues] = useState(settings);
  useEffect(() => setValues(settings), [settings]);
  return <section className="module-workspace">
    <ModuleHeader eyebrow="06 — SISTEMA" title="Configuración" subtitle="Identidad empresarial y gestión de copias de seguridad." />
    <form className="settings-card" onSubmit={event => { event.preventDefault(); onSave(values); }}>
      <h2>Datos de empresa</h2>
      <div className="settings-grid">
        {[["companyName", "Nombre de empresa"], ["taxId", "CIF / NIF"], ["address", "Dirección"], ["phone", "Teléfono"], ["email", "Correo electrónico"]].map(([key, label]) =>
          <label className="field" key={key}><span>{label}</span><input value={values[key] || ""}
            onChange={event => setValues(old => ({ ...old, [key]: event.target.value }))} /></label>)}
      </div>
      <button className="gold-button" type="submit"><Check size={16} /> Guardar configuración</button>
    </form>
    <div className="settings-card"><h2>Copias de seguridad</h2>
      <p>Exporta los registros locales en un archivo JSON para conservar una copia externa.</p>
      <div className="backup-actions"><button className="gold-button" type="button" onClick={onExport}><Download size={16} /> Descargar copia</button>
        <label className="secondary-button upload-button"><Archive size={16} /> Restaurar copia<input type="file" accept=".json,application/json" onChange={onImport} /></label></div>
      <div className="info-note"><CircleAlert size={18} /><span>La copia contiene datos empresariales. Guárdala en un lugar protegido. El almacenamiento local no equivale a una base de datos sincronizada.</span></div>
    </div>
  </section>;
}

export default App;
