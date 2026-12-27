
/**
 * ============================================================
 * SPECULA BUSINESS
 * CENTRAL SETTINGS ENGINE
 * ============================================================
 *
 * Configuración centralizada del ecosistema BUSINESS.
 *
 * Responsabilidades:
 * - Preferencias generales.
 * - Configuración por empresa.
 * - Parámetros contables y fiscales.
 * - Formatos y numeración.
 * - Activación de módulos.
 * - Valores predeterminados.
 * - Persistencia local.
 * - Preparación para sincronización remota.
 *
 * IMPORTANTE:
 * Esta capa gestiona preferencias, no permisos de seguridad.
 * Los permisos reales se validan en permissions.js y backend.
 */

const SETTINGS_VERSION = 1;

export const SETTINGS_STORAGE_KEY =
  "specula-business-settings";

export const SETTINGS_EVENT =
  "specula:settings-changed";

// ============================================================
// 1. CONFIGURACIÓN GENERAL
// ============================================================

export const DEFAULT_SETTINGS = {
  version: SETTINGS_VERSION,

  general: {
    language: "es",
    locale: "es-ES",
    timezone: "Europe/Madrid",
    currency: "EUR",
    country: "ES",
    dateFormat: "dd/MM/yyyy",
    timeFormat: "24h",
    decimalSeparator: ",",
    thousandsSeparator: ".",
    theme: "dark",
    compactMode: false,
    notifications: true,
    sounds: false,
    autosave: true,
    autosaveInterval: 30,
  },

  company: {
    name: "",
    legalName: "",
    taxId: "",
    address: "",
    postalCode: "",
    city: "",
    province: "",
    country: "ES",
    phone: "",
    email: "",
    website: "",
    logo: null,
    fiscalYearStart: "01-01",
    businessActivity: "",
    defaultPaymentTerm: 30,
  },

  accounting: {
    accountingEnabled: true,
    accountingMethod: "accrual",
    fiscalYear: null,
    fiscalYearStartMonth: 1,

    currency: "EUR",
    decimalPlaces: 2,

    defaultVatRate: 21,

    vatRates: [
      {
        id: "vat-general",
        name: "IVA general",
        rate: 21,
        active: true,
      },
      {
        id: "vat-reduced",
        name: "IVA reducido",
        rate: 10,
        active: true,
      },
      {
        id: "vat-super-reduced",
        name: "IVA superreducido",
        rate: 4,
        active: true,
      },
      {
        id: "vat-zero",
        name: "Tipo cero",
        rate: 0,
        active: true,
      },
    ],

    defaultRetentionRate: 0,

    retentionRates: [
      {
        id: "retention-0",
        name: "Sin retención",
        rate: 0,
        active: true,
      },
      {
        id: "retention-7",
        name: "Retención 7%",
        rate: 7,
        active: true,
      },
      {
        id: "retention-15",
        name: "Retención 15%",
        rate: 15,
        active: true,
      },
    ],

    defaultExpenseCategory: "general",
    automaticAccounting: false,
    requireExpenseApproval: true,
    requireInvoiceApproval: false,

    chartOfAccounts: {
      enabled: true,
      plan: "PGC",
      customized: false,
    },

    closing: {
      automaticClosing: false,
      requireConfirmation: true,
    },
  },

  invoicing: {
    enabled: true,

    defaultSeries: "F",
    invoicePrefix: "F",
    nextInvoiceNumber: 1,
    invoiceNumberPadding: 5,

    rectificationSeries: "R",
    quoteSeries: "P",
    deliveryNoteSeries: "A",

    includeCompanyLogo: true,
    includePaymentDetails: true,
    includeTaxBreakdown: true,

    defaultPaymentMethod: "transfer",
    defaultPaymentDays: 30,

    defaultNotes: "",
    footerText: "",

    allowDraftInvoices: true,
    requireCustomer: true,
    requireInvoiceApproval: false,
  },

  formats: {
    date: "dd/MM/yyyy",
    dateTime: "dd/MM/yyyy HH:mm",
    time: "HH:mm",

    currency: "EUR",
    currencyPosition: "after",

    decimalSeparator: ",",
    thousandsSeparator: ".",
    decimalPlaces: 2,

    paperSize: "A4",
    pdfOrientation: "portrait",

    invoiceFilename: "FACTURA_{number}_{date}",
    reportFilename: "INFORME_{company}_{date}",
  },

  modules: {
    dashboard: {
      enabled: true,
    },
    accounting: {
      enabled: true,
    },
    invoicing: {
      enabled: true,
    },
    customers: {
      enabled: true,
    },
    suppliers: {
      enabled: true,
    },
    expenses: {
      enabled: true,
    },
    income: {
      enabled: true,
    },
    treasury: {
      enabled: true,
    },
    employees: {
      enabled: true,
    },
    technicians: {
      enabled: true,
    },
    projects: {
      enabled: true,
    },
    services: {
      enabled: true,
    },
    purchases: {
      enabled: true,
    },
    warehouse: {
      enabled: true,
    },
    vehicles: {
      enabled: true,
    },
    contracts: {
      enabled: true,
    },
    agenda: {
      enabled: true,
    },
    reports: {
      enabled: true,
    },
    documents: {
      enabled: true,
    },
    taxation: {
      enabled: true,
    },
    ai: {
      enabled: true,
    },
    integrations: {
      enabled: true,
    },
    settings: {
      enabled: true,
    },
  },

  notifications: {
    invoiceDue: true,
    paymentReceived: true,
    overduePayments: true,
    expenseCreated: true,
    lowStock: true,
    contractExpiration: true,
    vehicleMaintenance: true,
    employeeEvents: true,
    systemAlerts: true,
    aiAlerts: true,
    emailNotifications: false,
    desktopNotifications: true,
  },

  automation: {
    enabled: false,
    automaticInvoiceReminders: false,
    automaticExpenseClassification: false,
    automaticDocumentOrganization: false,
    automaticRecurringInvoices: false,
    automaticBackups: true,
    backupFrequency: "daily",
  },

  privacy: {
    analyticsEnabled: true,
    shareAnonymousDiagnostics: false,
    aiDataProcessing: true,
    requireConfirmationForDeletion: true,
    requireConfirmationForFinancialChanges: true,
  },

  integrations: {
    supabase: {
      enabled: false,
      synchronized: false,
    },
    speculaCommercial: {
      enabled: false,
      synchronized: false,
    },
    speculaMaster: {
      enabled: false,
      synchronized: false,
    },
    stripe: {
      enabled: false,
    },
    email: {
      enabled: false,
    },
  },

  custom: {},
};

// ============================================================
// 2. UTILIDADES INTERNAS
// ============================================================

function clone(value) {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }

  return JSON.parse(JSON.stringify(value));
}

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function deepMerge(target, source) {
  const result = clone(target);

  if (!isPlainObject(source)) {
    return result;
  }

  for (const key of Object.keys(source)) {
    const incoming = source[key];

    if (isPlainObject(incoming)) {
      result[key] = deepMerge(
        isPlainObject(result[key]) ? result[key] : {},
        incoming
      );
    } else {
      result[key] = clone(incoming);
    }
  }

  return result;
}

function getLocalStorage() {
  try {
    if (typeof localStorage === "undefined") {
      return null;
    }

    return localStorage;
  } catch {
    return null;
  }
}

function normalizeCompanyId(companyId) {
  if (
    typeof companyId !== "string" ||
    !companyId.trim()
  ) {
    return "default";
  }

  return companyId.trim();
}

function getStorageKey(companyId) {
  return `${SETTINGS_STORAGE_KEY}:${normalizeCompanyId(companyId)}`;
}

function getPathValue(object, path) {
  return path
    .split(".")
    .reduce((current, key) => {
      if (
        current === null ||
        current === undefined
      ) {
        return undefined;
      }

      return current[key];
    }, object);
}

function setPathValue(object, path, value) {
  const keys = path.split(".");

  if (
    keys.length === 0 ||
    keys.some(
      key =>
        !key ||
        ["__proto__", "prototype", "constructor"].includes(key)
    )
  ) {
    throw new Error("Ruta de configuración no válida.");
  }

  let current = object;

  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];

    if (!isPlainObject(current[key])) {
      current[key] = {};
    }

    current = current[key];
  }

  current[keys[keys.length - 1]] = clone(value);
}

// ============================================================
// 3. MIGRACIONES
// ============================================================

function migrateSettings(settings) {
  if (!isPlainObject(settings)) {
    return clone(DEFAULT_SETTINGS);
  }

  const migrated = clone(settings);

  const version = Number(migrated.version || 0);

  if (version < 1) {
    migrated.general = migrated.general || {};
    migrated.accounting = migrated.accounting || {};
    migrated.modules = migrated.modules || {};
  }

  migrated.version = SETTINGS_VERSION;

  return deepMerge(DEFAULT_SETTINGS, migrated);
}

// ============================================================
// 4. VALIDACIÓN
// ============================================================

export function validateSettings(settings) {
  const errors = [];

  if (!isPlainObject(settings)) {
    return {
      valid: false,
      errors: ["La configuración debe ser un objeto."],
    };
  }

  if (
    settings.accounting?.defaultVatRate !== undefined &&
    (
      !Number.isFinite(
        Number(settings.accounting.defaultVatRate)
      ) ||
      Number(settings.accounting.defaultVatRate) < 0 ||
      Number(settings.accounting.defaultVatRate) > 100
    )
  ) {
    errors.push("El IVA predeterminado debe estar entre 0 y 100.");
  }

  if (
    settings.accounting?.defaultRetentionRate !== undefined &&
    (
      !Number.isFinite(
        Number(settings.accounting.defaultRetentionRate)
      ) ||
      Number(settings.accounting.defaultRetentionRate) < 0 ||
      Number(settings.accounting.defaultRetentionRate) > 100
    )
  ) {
    errors.push("La retención debe estar entre 0 y 100.");
  }

  if (
    settings.accounting?.decimalPlaces !== undefined &&
    (
      !Number.isInteger(
        settings.accounting.decimalPlaces
      ) ||
      settings.accounting.decimalPlaces < 0 ||
      settings.accounting.decimalPlaces > 4
    )
  ) {
    errors.push("Los decimales contables no son válidos.");
  }

  if (
    settings.invoicing?.nextInvoiceNumber !== undefined &&
    (
      !Number.isInteger(
        settings.invoicing.nextInvoiceNumber
      ) ||
      settings.invoicing.nextInvoiceNumber < 1
    )
  ) {
    errors.push("El siguiente número de factura no es válido.");
  }

  if (
    settings.accounting?.vatRates !== undefined &&
    !Array.isArray(settings.accounting.vatRates)
  ) {
    errors.push("Los tipos de IVA deben ser una lista.");
  }

  if (
    settings.accounting?.vatRates &&
    Array.isArray(settings.accounting.vatRates)
  ) {
    for (const rate of settings.accounting.vatRates) {
      if (
        !Number.isFinite(Number(rate.rate)) ||
        Number(rate.rate) < 0 ||
        Number(rate.rate) > 100
      ) {
        errors.push(
          `Tipo de IVA no válido: ${rate.name || rate.id || "sin nombre"}.`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ============================================================
// 5. PERSISTENCIA
// ============================================================

export function loadSettings(companyId = "default") {
  const storage = getLocalStorage();

  if (!storage) {
    return clone(DEFAULT_SETTINGS);
  }

  try {
    const raw = storage.getItem(
      getStorageKey(companyId)
    );

    if (!raw) {
      return clone(DEFAULT_SETTINGS);
    }

    const parsed = JSON.parse(raw);
    const migrated = migrateSettings(parsed);

    const validation = validateSettings(migrated);

    if (!validation.valid) {
      console.error(
        "[SPECULA SETTINGS] Configuración inválida:",
        validation.errors
      );

      return clone(DEFAULT_SETTINGS);
    }

    return migrated;
  } catch (error) {
    console.error(
      "[SPECULA SETTINGS] Error cargando configuración:",
      error
    );

    return clone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(
  settings,
  companyId = "default"
) {
  const validation = validateSettings(settings);

  if (!validation.valid) {
    throw new Error(
      `Configuración no válida: ${validation.errors.join(" ")}`
    );
  }

  const storage = getLocalStorage();

  if (!storage) {
    throw new Error(
      "El almacenamiento local no está disponible."
    );
  }

  const normalized = migrateSettings(settings);

  storage.setItem(
    getStorageKey(companyId),
    JSON.stringify(normalized)
  );

  emitSettingsChanged({
    companyId: normalizeCompanyId(companyId),
    settings: normalized,
  });

  return clone(normalized);
}

// ============================================================
// 6. EVENTOS
// ============================================================

function emitSettingsChanged(detail) {
  try {
    if (
      typeof window !== "undefined" &&
      typeof window.dispatchEvent === "function" &&
      typeof CustomEvent !== "undefined"
    ) {
      window.dispatchEvent(
        new CustomEvent(SETTINGS_EVENT, {
          detail,
        })
      );
    }
  } catch (error) {
    console.warn(
      "[SPECULA SETTINGS] No se pudo emitir el evento:",
      error
    );
  }
}

export function subscribeSettings(callback) {
  if (
    typeof window === "undefined" ||
    typeof callback !== "function"
  ) {
    return () => {};
  }

  const handler = event => {
    callback(event.detail);
  };

  window.addEventListener(
    SETTINGS_EVENT,
    handler
  );

  return () => {
    window.removeEventListener(
      SETTINGS_EVENT,
      handler
    );
  };
}

// ============================================================
// 7. API PRINCIPAL
// ============================================================

export function getSettings(companyId = "default") {
  return loadSettings(companyId);
}

export function updateSettings(
  changes,
  companyId = "default"
) {
  if (!isPlainObject(changes)) {
    throw new TypeError(
      "Los cambios deben ser un objeto."
    );
  }

  const current = loadSettings(companyId);

  const updated = deepMerge(
    current,
    changes
  );

  return saveSettings(
    updated,
    companyId
  );
}

export function getSetting(
  path,
  fallback,
  companyId = "default"
) {
  if (typeof path !== "string" || !path.trim()) {
    throw new TypeError(
      "Debes indicar una ruta de configuración."
    );
  }

  const settings = loadSettings(companyId);
  const value = getPathValue(settings, path);

  return value === undefined
    ? fallback
    : clone(value);
}

export function setSetting(
  path,
  value,
  companyId = "default"
) {
  if (typeof path !== "string" || !path.trim()) {
    throw new TypeError(
      "La ruta de configuración no es válida."
    );
  }

  const settings = loadSettings(companyId);

  setPathValue(settings, path, value);

  return saveSettings(
    settings,
    companyId
  );
}

export function resetSettings(companyId = "default") {
  return saveSettings(
    clone(DEFAULT_SETTINGS),
    companyId
  );
}

// ============================================================
// 8. GESTIÓN DE MÓDULOS
// ============================================================

export function getModuleSettings(
  moduleName,
  companyId = "default"
) {
  return getSetting(
    `modules.${moduleName}`,
    null,
    companyId
  );
}

export function isModuleEnabled(
  moduleName,
  companyId = "default"
) {
  const moduleSettings = getModuleSettings(
    moduleName,
    companyId
  );

  return moduleSettings?.enabled === true;
}

export function setModuleEnabled(
  moduleName,
  enabled,
  companyId = "default"
) {
  if (typeof moduleName !== "string" || !moduleName.trim()) {
    throw new TypeError("Nombre de módulo no válido.");
  }

  return setSetting(
    `modules.${moduleName}.enabled`,
    Boolean(enabled),
    companyId
  );
}

export function getEnabledModules(companyId = "default") {
  const modules = getSetting(
    "modules",
    {},
    companyId
  );

  return Object.entries(modules)
    .filter(([, config]) => config?.enabled === true)
    .map(([name]) => name);
}

// ============================================================
// 9. GESTIÓN CONTABLE
// ============================================================

export function getVatRates(companyId = "default") {
  return getSetting(
    "accounting.vatRates",
    [],
    companyId
  ).filter(rate => rate.active !== false);
}

export function setVatRates(
  rates,
  companyId = "default"
) {
  if (!Array.isArray(rates)) {
    throw new TypeError(
      "Los tipos de IVA deben ser una lista."
    );
  }

  return setSetting(
    "accounting.vatRates",
    rates,
    companyId
  );
}

export function getRetentionRates(companyId = "default") {
  return getSetting(
    "accounting.retentionRates",
    [],
    companyId
  ).filter(rate => rate.active !== false);
}

// ============================================================
// 10. FORMATOS
// ============================================================

export function getCurrencyFormat(companyId = "default") {
  const settings = loadSettings(companyId);

  return {
    currency: settings.general.currency,
    locale: settings.general.locale,
    decimalPlaces: settings.formats.decimalPlaces,
    decimalSeparator: settings.formats.decimalSeparator,
    thousandsSeparator: settings.formats.thousandsSeparator,
  };
}

export function getDateFormat(companyId = "default") {
  return getSetting(
    "formats.date",
    "dd/MM/yyyy",
    companyId
  );
}

// ============================================================
// 11. EXPORTACIÓN E IMPORTACIÓN
// ============================================================

export function exportSettings(companyId = "default") {
  const settings = loadSettings(companyId);

  return {
    application: "SPECULA BUSINESS",
    type: "settings-backup",
    version: SETTINGS_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
  };
}

export function importSettings(
  backup,
  companyId = "default"
) {
  if (
    !isPlainObject(backup) ||
    !isPlainObject(backup.settings)
  ) {
    throw new Error(
      "El archivo de configuración no es válido."
    );
  }

  const imported = migrateSettings(
    backup.settings
  );

  const validation = validateSettings(imported);

  if (!validation.valid) {
    throw new Error(
      validation.errors.join(" ")
    );
  }

  return saveSettings(
    imported,
    companyId
  );
}

// ============================================================
// 12. INFORMACIÓN DEL SISTEMA
// ============================================================

export function getSettingsInfo(companyId = "default") {
  const settings = loadSettings(companyId);

  return {
    application: "SPECULA BUSINESS",
    version: SETTINGS_VERSION,
    companyId: normalizeCompanyId(companyId),
    modulesCount: Object.keys(settings.modules).length,
    enabledModules: getEnabledModules(companyId),
    currency: settings.general.currency,
    locale: settings.general.locale,
    storage: getLocalStorage()
      ? "local"
      : "unavailable",
  };
}

// ============================================================
// 13. EXPORTACIÓN PREDETERMINADA
// ============================================================

export default {
  SETTINGS_VERSION,
  SETTINGS_STORAGE_KEY,
  SETTINGS_EVENT,
  DEFAULT_SETTINGS,

  loadSettings,
  saveSettings,
  getSettings,
  updateSettings,
  getSetting,
  setSetting,
  resetSettings,

  validateSettings,
  subscribeSettings,

  getModuleSettings,
  isModuleEnabled,
  setModuleEnabled,
  getEnabledModules,

  getVatRates,
  setVatRates,
  getRetentionRates,

  getCurrencyFormat,
  getDateFormat,

  exportSettings,
  importSettings,
  getSettingsInfo,
};
