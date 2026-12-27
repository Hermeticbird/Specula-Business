
/**
 * SPECULA BUSINESS 2.0
 * Central Module Registry
 *
 * Catálogo central de navegación, módulos, formularios,
 * capacidades y datos iniciales.
 *
 * IMPORTANTE:
 * - Los IDs son identificadores internos estables.
 * - No duplicar esta información en App.jsx.
 * - Los datos iniciales permanecen vacíos.
 * - Las capacidades de frontend no sustituyen RLS.
 */

import {
  LayoutDashboard,
  Calculator,
  FileText,
  Wallet,
  Receipt,
  Users,
  Truck,
  UserRound,
  Package,
  BriefcaseBusiness,
  FileCheck,
  CarFront,
  CalendarDays,
  FolderOpen,
  ChartNoAxesCombined,
  BrainCircuit,
  Settings,
  Landmark,
  ClipboardList,
  ShieldCheck,
  Plug,
  Database,
} from "lucide-react";

/* -------------------------------------------------------
   CONFIGURACIÓN GENERAL
------------------------------------------------------- */

export const MODULE_GROUPS = Object.freeze({
  GENERAL: "GENERAL",
  FINANZAS: "FINANZAS",
  GESTION: "GESTIÓN",
  OPERACIONES: "OPERACIONES",
  CONTROL: "CONTROL",
  INTELIGENCIA: "INTELIGENCIA",
  SISTEMA: "SISTEMA",
});

/* -------------------------------------------------------
   NAVEGACIÓN
------------------------------------------------------- */

export const navigation = [
  {
    id: "general",
    label: MODULE_GROUPS.GENERAL,
    modules: ["dashboard"],
  },
  {
    id: "finanzas",
    label: MODULE_GROUPS.FINANZAS,
    modules: [
      "accounting",
      "invoicing",
      "treasury",
      "expenses",
    ],
  },
  {
    id: "gestion",
    label: MODULE_GROUPS.GESTION,
    modules: [
      "customers",
      "suppliers",
      "employees",
      "contracts",
    ],
  },
  {
    id: "operaciones",
    label: MODULE_GROUPS.OPERACIONES,
    modules: [
      "inventory",
      "operations",
      "fleet",
      "calendar",
      "documents",
    ],
  },
  {
    id: "control",
    label: MODULE_GROUPS.CONTROL,
    modules: ["reports"],
  },
  {
    id: "inteligencia",
    label: MODULE_GROUPS.INTELIGENCIA,
    modules: ["ai"],
  },
  {
    id: "sistema",
    label: MODULE_GROUPS.SISTEMA,
    modules: ["settings"],
  },
];

/* -------------------------------------------------------
   INFORMACIÓN DE MÓDULOS
------------------------------------------------------- */

export const moduleInfo = {
  dashboard: {
    id: "dashboard",
    title: "Panel de control",
    subtitle: "Visión general de la actividad empresarial",
    description: "Indicadores, actividad reciente y situación general.",
    icon: LayoutDashboard,
    group: MODULE_GROUPS.GENERAL,
    route: "/",
    status: "active",
    visible: true,
  },

  accounting: {
    id: "accounting",
    title: "Contabilidad",
    subtitle: "Control económico y contable",
    description: "Asientos, cuentas, ejercicios y balances.",
    icon: Calculator,
    group: MODULE_GROUPS.FINANZAS,
    route: "/accounting",
    status: "development",
    visible: true,
  },

  invoicing: {
    id: "invoicing",
    title: "Facturación",
    subtitle: "Facturas emitidas y recibidas",
    description: "Gestión de facturas, series, vencimientos y cobros.",
    icon: FileText,
    group: MODULE_GROUPS.FINANZAS,
    route: "/invoicing",
    status: "development",
    visible: true,
  },

  treasury: {
    id: "treasury",
    title: "Tesorería",
    subtitle: "Control de liquidez y movimientos",
    description: "Caja, bancos, cobros, pagos y previsiones.",
    icon: Wallet,
    group: MODULE_GROUPS.FINANZAS,
    route: "/treasury",
    status: "development",
    visible: true,
  },

  expenses: {
    id: "expenses",
    title: "Gastos",
    subtitle: "Registro y control de gastos",
    description: "Gastos, categorías, justificantes y seguimiento.",
    icon: Receipt,
    group: MODULE_GROUPS.FINANZAS,
    route: "/expenses",
    status: "development",
    visible: true,
  },

  customers: {
    id: "customers",
    title: "Clientes",
    subtitle: "Cartera y relaciones comerciales",
    description: "Fichas, contactos, historial y saldos.",
    icon: Users,
    group: MODULE_GROUPS.GESTION,
    route: "/customers",
    status: "development",
    visible: true,
  },

  suppliers: {
    id: "suppliers",
    title: "Proveedores",
    subtitle: "Gestión de proveedores y compras",
    description: "Fichas, contactos, facturas y pagos.",
    icon: Truck,
    group: MODULE_GROUPS.GESTION,
    route: "/suppliers",
    status: "development",
    visible: true,
  },

  employees: {
    id: "employees",
    title: "Personal y técnicos",
    subtitle: "Equipo humano de la empresa",
    description: "Empleados, técnicos, costes y actividad.",
    icon: UserRound,
    group: MODULE_GROUPS.GESTION,
    route: "/employees",
    status: "development",
    visible: true,
  },

  inventory: {
    id: "inventory",
    title: "Inventario",
    subtitle: "Materiales, productos y existencias",
    description: "Control de stock, almacenes y movimientos.",
    icon: Package,
    group: MODULE_GROUPS.OPERACIONES,
    route: "/inventory",
    status: "development",
    visible: true,
  },

  operations: {
    id: "operations",
    title: "Operaciones",
    subtitle: "Trabajos y actividad empresarial",
    description: "Servicios, intervenciones y expedientes.",
    icon: BriefcaseBusiness,
    group: MODULE_GROUPS.OPERACIONES,
    route: "/operations",
    status: "development",
    visible: true,
  },

  contracts: {
    id: "contracts",
    title: "Contratos",
    subtitle: "Acuerdos y servicios contratados",
    description: "Contratos, renovaciones, condiciones y vigencias.",
    icon: FileCheck,
    group: MODULE_GROUPS.GESTION,
    route: "/contracts",
    status: "development",
    visible: true,
  },

  fleet: {
    id: "fleet",
    title: "Flota y vehículos",
    subtitle: "Gestión de vehículos empresariales",
    description: "Vehículos, documentación, revisiones y costes.",
    icon: CarFront,
    group: MODULE_GROUPS.OPERACIONES,
    route: "/fleet",
    status: "development",
    visible: true,
  },

  calendar: {
    id: "calendar",
    title: "Agenda",
    subtitle: "Organización y planificación",
    description: "Calendario, tareas, citas y vencimientos.",
    icon: CalendarDays,
    group: MODULE_GROUPS.OPERACIONES,
    route: "/calendar",
    status: "development",
    visible: true,
  },

  documents: {
    id: "documents",
    title: "Documentación",
    subtitle: "Archivo documental de la empresa",
    description: "Documentos, justificantes y archivos.",
    icon: FolderOpen,
    group: MODULE_GROUPS.OPERACIONES,
    route: "/documents",
    status: "development",
    visible: true,
  },

  reports: {
    id: "reports",
    title: "Informes",
    subtitle: "Análisis y resultados",
    description: "Informes económicos, operativos y de rendimiento.",
    icon: ChartNoAxesCombined,
    group: MODULE_GROUPS.CONTROL,
    route: "/reports",
    status: "development",
    visible: true,
  },

  ai: {
    id: "ai",
    title: "Specula AI",
    subtitle: "Inteligencia aplicada a la empresa",
    description: "Asistencia, análisis y automatización inteligente.",
    icon: BrainCircuit,
    group: MODULE_GROUPS.INTELIGENCIA,
    route: "/ai",
    status: "development",
    visible: true,
  },

  settings: {
    id: "settings",
    title: "Configuración",
    subtitle: "Preferencias y administración",
    description: "Datos de empresa, usuarios, módulos e integraciones.",
    icon: Settings,
    group: MODULE_GROUPS.SISTEMA,
    route: "/settings",
    status: "development",
    visible: true,
  },
};

/* -------------------------------------------------------
   CAPACIDADES Y PERMISOS
------------------------------------------------------- */

/**
 * Estas capacidades describen las necesidades de cada módulo.
 * La autorización definitiva deberá validarse en backend/RLS.
 */

export const moduleCapabilities = {
  dashboard: {
    capability: null,
    permissions: ["dashboard.view"],
    tools: ["view_indicators", "view_recent_activity"],
  },

  accounting: {
    capability: "business.accounting",
    permissions: [
      "accounting.view",
      "accounting.create",
      "accounting.edit",
      "accounting.delete",
      "accounting.export",
    ],
    tools: [
      "chart_of_accounts",
      "journal_entries",
      "account_balances",
      "fiscal_years",
      "financial_statements",
    ],
  },

  invoicing: {
    capability: "business.invoicing",
    permissions: [
      "invoicing.view",
      "invoicing.create",
      "invoicing.edit",
      "invoicing.delete",
      "invoicing.issue",
      "invoicing.export",
    ],
    tools: [
      "sales_invoices",
      "purchase_invoices",
      "credit_notes",
      "invoice_series",
      "payment_status",
      "invoice_pdf",
    ],
  },

  treasury: {
    capability: "business.treasury",
    permissions: [
      "treasury.view",
      "treasury.create",
      "treasury.edit",
      "treasury.reconcile",
      "treasury.export",
    ],
    tools: [
      "cash_accounts",
      "bank_accounts",
      "collections",
      "payments",
      "cash_forecast",
      "reconciliation",
    ],
  },

  expenses: {
    capability: "business.accounting",
    permissions: [
      "expenses.view",
      "expenses.create",
      "expenses.edit",
      "expenses.delete",
      "expenses.approve",
    ],
    tools: [
      "expense_register",
      "expense_categories",
      "receipts",
      "recurring_expenses",
    ],
  },

  customers: {
    capability: "business.crm",
    permissions: [
      "customers.view",
      "customers.create",
      "customers.edit",
      "customers.delete",
      "customers.export",
    ],
    tools: [
      "customer_records",
      "contacts",
      "customer_history",
      "customer_balances",
    ],
  },

  suppliers: {
    capability: "business.suppliers",
    permissions: [
      "suppliers.view",
      "suppliers.create",
      "suppliers.edit",
      "suppliers.delete",
    ],
    tools: [
      "supplier_records",
      "supplier_contacts",
      "purchase_history",
      "supplier_balances",
    ],
  },

  employees: {
    capability: "business.payroll",
    permissions: [
      "employees.view",
      "employees.create",
      "employees.edit",
      "employees.delete",
      "employees.costs.view",
    ],
    tools: [
      "employee_records",
      "technician_records",
      "workload",
      "employee_costs",
      "performance",
    ],
  },

  inventory: {
    capability: "business.inventory",
    permissions: [
      "inventory.view",
      "inventory.create",
      "inventory.edit",
      "inventory.delete",
      "inventory.adjust",
    ],
    tools: [
      "products",
      "stock",
      "warehouses",
      "stock_movements",
      "stock_alerts",
    ],
  },

  operations: {
    capability: "business.operations",
    permissions: [
      "operations.view",
      "operations.create",
      "operations.edit",
      "operations.assign",
      "operations.close",
    ],
    tools: [
      "work_orders",
      "service_records",
      "interventions",
      "technical_files",
      "commercial_sync",
    ],
  },

  contracts: {
    capability: "business.contracts",
    permissions: [
      "contracts.view",
      "contracts.create",
      "contracts.edit",
      "contracts.delete",
      "contracts.renew",
    ],
    tools: [
      "contract_records",
      "contract_renewals",
      "contract_conditions",
      "contract_alerts",
    ],
  },

  fleet: {
    capability: "business.fleet",
    permissions: [
      "fleet.view",
      "fleet.create",
      "fleet.edit",
      "fleet.delete",
    ],
    tools: [
      "vehicle_records",
      "vehicle_documents",
      "maintenance",
      "vehicle_costs",
    ],
  },

  calendar: {
    capability: "business.calendar",
    permissions: [
      "calendar.view",
      "calendar.create",
      "calendar.edit",
      "calendar.delete",
      "calendar.assign",
    ],
    tools: [
      "appointments",
      "tasks",
      "deadlines",
      "technician_schedule",
    ],
  },

  documents: {
    capability: "business.documents",
    permissions: [
      "documents.view",
      "documents.upload",
      "documents.edit",
      "documents.delete",
      "documents.download",
    ],
    tools: [
      "document_library",
      "attachments",
      "receipts",
      "document_categories",
    ],
  },

  reports: {
    capability: "business.reports",
    permissions: [
      "reports.view",
      "reports.create",
      "reports.export",
    ],
    tools: [
      "financial_reports",
      "expense_reports",
      "income_reports",
      "technician_reports",
      "profitability",
    ],
  },

  ai: {
    capability: "business.ai",
    permissions: [
      "ai.use",
      "ai.analyze",
      "ai.automate",
    ],
    tools: [
      "business_assistant",
      "document_analysis",
      "financial_analysis",
      "automation_suggestions",
    ],
  },

  settings: {
    capability: null,
    permissions: [
      "settings.view",
      "settings.edit",
      "settings.modules.manage",
      "settings.integrations.manage",
    ],
    tools: [
      "company_preferences",
      "accounting_preferences",
      "module_configuration",
      "integrations",
      "user_preferences",
    ],
  },
};

/* -------------------------------------------------------
   ESQUEMAS DE ENTIDADES
------------------------------------------------------- */

/**
 * Esquemas descriptivos para formularios y validaciones.
 * No crean tablas automáticamente.
 *
 * type:
 * text | email | phone | number | currency | date |
 * datetime | select | textarea | checkbox | relation
 */

export const entitySchemas = {
  accounting: {
    table: "accounting_entries",
    title: "Asiento contable",
    fields: [
      { name: "entry_number", label: "Número", type: "text", required: false },
      { name: "entry_date", label: "Fecha", type: "date", required: true },
      { name: "description", label: "Concepto", type: "text", required: true },
      { name: "reference", label: "Referencia", type: "text" },
      { name: "debit", label: "Debe", type: "currency" },
      { name: "credit", label: "Haber", type: "currency" },
      { name: "status", label: "Estado", type: "select", options: ["draft", "posted", "cancelled"] },
    ],
  },

  invoicing: {
    table: "invoices",
    title: "Factura",
    fields: [
      { name: "number", label: "Número de factura", type: "text", required: true },
      { name: "type", label: "Tipo", type: "select", options: ["issued", "received"], required: true },
      { name: "customer_id", label: "Cliente", type: "relation" },
      { name: "supplier_id", label: "Proveedor", type: "relation" },
      { name: "issue_date", label: "Fecha de emisión", type: "date", required: true },
      { name: "due_date", label: "Vencimiento", type: "date" },
      { name: "base_amount", label: "Base imponible", type: "currency" },
      { name: "tax_amount", label: "IVA", type: "currency" },
      { name: "total", label: "Total", type: "currency" },
      { name: "status", label: "Estado", type: "select", options: ["draft", "issued", "paid", "overdue", "cancelled"] },
    ],
  },

  treasury: {
    table: "treasury_movements",
    title: "Movimiento de tesorería",
    fields: [
      { name: "movement_date", label: "Fecha", type: "date", required: true },
      { name: "type", label: "Tipo", type: "select", options: ["income", "expense", "transfer"] },
      { name: "account_name", label: "Cuenta", type: "text" },
      { name: "description", label: "Concepto", type: "text", required: true },
      { name: "amount", label: "Importe", type: "currency", required: true },
      { name: "reference", label: "Referencia", type: "text" },
      { name: "reconciled", label: "Conciliado", type: "checkbox" },
    ],
  },

  expenses: {
    table: "expenses",
    title: "Gasto",
    fields: [
      { name: "date", label: "Fecha", type: "date", required: true },
      { name: "supplier_id", label: "Proveedor", type: "relation" },
      { name: "category", label: "Categoría", type: "text", required: true },
      { name: "description", label: "Descripción", type: "text", required: true },
      { name: "base_amount", label: "Base imponible", type: "currency" },
      { name: "tax_rate", label: "Tipo de IVA", type: "number" },
      { name: "tax_amount", label: "IVA", type: "currency" },
      { name: "total", label: "Total", type: "currency", required: true },
      { name: "document_url", label: "Justificante", type: "text" },
      { name: "status", label: "Estado", type: "select", options: ["pending", "approved", "rejected", "paid"] },
    ],
  },

  customers: {
    table: "customers",
    title: "Cliente",
    fields: [
      { name: "customer_type", label: "Tipo de cliente", type: "select", options: ["company", "individual"] },
      { name: "name", label: "Nombre o razón social", type: "text", required: true },
      { name: "tax_id", label: "NIF/CIF", type: "text" },
      { name: "email", label: "Correo electrónico", type: "email" },
      { name: "phone", label: "Teléfono", type: "phone" },
      { name: "address", label: "Dirección", type: "text" },
      { name: "postal_code", label: "Código postal", type: "text" },
      { name: "city", label: "Localidad", type: "text" },
      { name: "notes", label: "Observaciones", type: "textarea" },
      { name: "active", label: "Activo", type: "checkbox" },
    ],
  },

  suppliers: {
    table: "suppliers",
    title: "Proveedor",
    fields: [
      { name: "name", label: "Razón social", type: "text", required: true },
      { name: "tax_id", label: "NIF/CIF", type: "text" },
      { name: "email", label: "Correo electrónico", type: "email" },
      { name: "phone", label: "Teléfono", type: "phone" },
      { name: "address", label: "Dirección", type: "text" },
      { name: "city", label: "Localidad", type: "text" },
      { name: "payment_terms", label: "Condiciones de pago", type: "text" },
      { name: "notes", label: "Observaciones", type: "textarea" },
      { name: "active", label: "Activo", type: "checkbox" },
    ],
  },

  employees: {
    table: "employees",
    title: "Empleado o técnico",
    fields: [
      { name: "first_name", label: "Nombre", type: "text", required: true },
      { name: "last_name", label: "Apellidos", type: "text" },
      { name: "email", label: "Correo electrónico", type: "email" },
      { name: "phone", label: "Teléfono", type: "phone" },
      { name: "position", label: "Puesto", type: "text" },
      { name: "employee_code", label: "Código interno", type: "text" },
      { name: "start_date", label: "Fecha de alta", type: "date" },
      { name: "hourly_cost", label: "Coste por hora", type: "currency" },
      { name: "active", label: "Activo", type: "checkbox" },
    ],
  },

  inventory: {
    table: "inventory_items",
    title: "Artículo",
    fields: [
      { name: "sku", label: "Referencia", type: "text" },
      { name: "name", label: "Nombre", type: "text", required: true },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "category", label: "Categoría", type: "text" },
      { name: "unit", label: "Unidad", type: "text" },
      { name: "quantity", label: "Existencias", type: "number" },
      { name: "minimum_stock", label: "Stock mínimo", type: "number" },
      { name: "purchase_price", label: "Precio de compra", type: "currency" },
      { name: "sale_price", label: "Precio de venta", type: "currency" },
    ],
  },

  operations: {
    table: "operations",
    title: "Trabajo u operación",
    fields: [
      { name: "reference", label: "Referencia", type: "text" },
      { name: "title", label: "Título", type: "text", required: true },
      { name: "customer_id", label: "Cliente", type: "relation" },
      { name: "technician_id", label: "Técnico asignado", type: "relation" },
      { name: "start_date", label: "Fecha de inicio", type: "date" },
      { name: "due_date", label: "Fecha prevista", type: "date" },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "status", label: "Estado", type: "select", options: ["pending", "assigned", "in_progress", "completed", "cancelled"] },
      { name: "amount", label: "Importe", type: "currency" },
    ],
  },

  contracts: {
    table: "contracts",
    title: "Contrato",
    fields: [
      { name: "reference", label: "Referencia", type: "text" },
      { name: "customer_id", label: "Cliente", type: "relation", required: true },
      { name: "title", label: "Título", type: "text", required: true },
      { name: "start_date", label: "Fecha de inicio", type: "date" },
      { name: "end_date", label: "Fecha de finalización", type: "date" },
      { name: "renewal_date", label: "Próxima renovación", type: "date" },
      { name: "amount", label: "Importe", type: "currency" },
      { name: "status", label: "Estado", type: "select", options: ["draft", "active", "expired", "cancelled"] },
      { name: "notes", label: "Observaciones", type: "textarea" },
    ],
  },

  fleet: {
    table: "vehicles",
    title: "Vehículo",
    fields: [
      { name: "registration", label: "Matrícula", type: "text", required: true },
      { name: "brand", label: "Marca", type: "text" },
      { name: "model", label: "Modelo", type: "text" },
      { name: "vehicle_type", label: "Tipo", type: "text" },
      { name: "assigned_employee_id", label: "Responsable", type: "relation" },
      { name: "purchase_date", label: "Fecha de adquisición", type: "date" },
      { name: "insurance_expiry", label: "Vencimiento del seguro", type: "date" },
      { name: "inspection_date", label: "Próxima inspección", type: "date" },
      { name: "active", label: "En servicio", type: "checkbox" },
    ],
  },

  calendar: {
    table: "calendar_events",
    title: "Evento o tarea",
    fields: [
      { name: "title", label: "Título", type: "text", required: true },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "start_at", label: "Inicio", type: "datetime", required: true },
      { name: "end_at", label: "Finalización", type: "datetime" },
      { name: "assigned_to", label: "Responsable", type: "relation" },
      { name: "related_customer_id", label: "Cliente relacionado", type: "relation" },
      { name: "status", label: "Estado", type: "select", options: ["pending", "in_progress", "completed", "cancelled"] },
    ],
  },

  documents: {
    table: "documents",
    title: "Documento",
    fields: [
      { name: "name", label: "Nombre", type: "text", required: true },
      { name: "category", label: "Categoría", type: "text" },
      { name: "description", label: "Descripción", type: "textarea" },
      { name: "file_url", label: "Archivo", type: "text", required: true },
      { name: "mime_type", label: "Tipo de archivo", type: "text" },
      { name: "related_entity", label: "Elemento relacionado", type: "text" },
      { name: "uploaded_at", label: "Fecha de subida", type: "datetime" },
    ],
  },
};

/* -------------------------------------------------------
   DATOS INICIALES
------------------------------------------------------- */

/**
 * No se incluyen cifras, empresas ni registros de ejemplo.
 * Los datos reales llegarán desde Supabase.
 */

export const initialData = {
  dashboard: [],
  accounting: [],
  invoicing: [],
  treasury: [],
  expenses: [],
  customers: [],
  suppliers: [],
  employees: [],
  inventory: [],
  operations: [],
  contracts: [],
  fleet: [],
  calendar: [],
  documents: [],
  reports: [],
  ai: [],
  settings: [],
};

/* -------------------------------------------------------
   UTILIDADES DEL CATÁLOGO
------------------------------------------------------- */

export function getModuleInfo(moduleId) {
  return moduleInfo[moduleId] || null;
}

export function getModuleSchema(moduleId) {
  return entitySchemas[moduleId] || null;
}

export function getModuleCapabilities(moduleId) {
  return moduleCapabilities[moduleId] || null;
}

export function getNavigationModules() {
  return navigation.map((group) => ({
    ...group,
    items: group.modules
      .map((moduleId) => moduleInfo[moduleId])
      .filter(Boolean),
  }));
}

export function getAllModules() {
  return Object.values(moduleInfo);
}

export function getVisibleModules() {
  return getAllModules().filter((module) => module.visible);
}

export function getModulesByGroup(groupName) {
  return getAllModules().filter(
    (module) => module.group === groupName
  );
}

export function isModuleAvailable(moduleId, enabledModules = []) {
  const module = moduleInfo[moduleId];

  if (!module || !module.visible) {
    return false;
  }

  if (moduleId === "dashboard" || moduleId === "settings") {
    return true;
  }

  return Array.isArray(enabledModules) &&
    enabledModules.includes(moduleId);
}

export function getModuleStatusLabel(status) {
  const labels = {
    active: "Disponible",
    development: "En desarrollo",
    disabled: "Desactivado",
    beta: "Beta",
    maintenance: "En mantenimiento",
  };

  return labels[status] || "No disponible";
}

export function getInitialModuleData(moduleId) {
  const value = initialData[moduleId];

  return Array.isArray(value) ? [...value] : [];
}

export function getEntityField(moduleId, fieldName) {
  const schema = entitySchemas[moduleId];

  if (!schema || !Array.isArray(schema.fields)) {
    return null;
  }

  return schema.fields.find(
    (field) => field.name === fieldName
  ) || null;
}

/* -------------------------------------------------------
   VALIDACIÓN DEL CATÁLOGO
------------------------------------------------------- */

export function validateModuleRegistry() {
  const errors = [];
  const moduleIds = new Set();

  for (const group of navigation) {
    if (!Array.isArray(group.modules)) {
      errors.push(`El grupo ${group.id} no tiene módulos válidos.`);
      continue;
    }

    for (const moduleId of group.modules) {
      if (!moduleInfo[moduleId]) {
        errors.push(
          `El módulo "${moduleId}" aparece en navegación pero no existe en moduleInfo.`
        );
      }

      if (moduleIds.has(moduleId)) {
        errors.push(
          `El módulo "${moduleId}" está duplicado en navegación.`
        );
      }

      moduleIds.add(moduleId);
    }
  }

  for (const [moduleId, info] of Object.entries(moduleInfo)) {
    if (info.id !== moduleId) {
      errors.push(
        `El identificador interno de "${moduleId}" no coincide con su clave.`
      );
    }

    if (!moduleCapabilities[moduleId]) {
      errors.push(
        `Falta la definición de capacidades para "${moduleId}".`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    moduleCount: Object.keys(moduleInfo).length,
    navigationCount: moduleIds.size,
  };
}

export default {
  navigation,
  moduleInfo,
  entitySchemas,
  initialData,
  moduleCapabilities,
  getModuleInfo,
  getModuleSchema,
  getModuleCapabilities,
  getNavigationModules,
  getAllModules,
  getVisibleModules,
  getModulesByGroup,
  isModuleAvailable,
  getModuleStatusLabel,
  getInitialModuleData,
  getEntityField,
  validateModuleRegistry,
};
