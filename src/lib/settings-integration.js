
/**
 * ============================================================
 * SPECULA BUSINESS
 * SETTINGS INTEGRATION
 * ============================================================
 *
 * Integra el motor de configuración con:
 * - Contexto de empresa.
 * - Identificación del usuario.
 * - Registro de auditoría.
 * - Gestión de módulos.
 * - Configuración contable.
 *
 * IMPORTANTE:
 * - No sustituye settings.js.
 * - No sustituye permissions.js.
 * - No constituye una capa de seguridad.
 * - La validación definitiva debe realizarse también
 *   en backend cuando exista sincronización remota.
 */

import {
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
  DEFAULT_SETTINGS,
} from "./settings.js";

import {
  logAudit,
  AUDIT_ACTIONS,
  AUDIT_CATEGORIES,
} from "./audit.js";

// ============================================================
// 1. CONFIGURACIÓN
// ============================================================

export const SETTINGS_INTEGRATION_CONFIG = {
  version: 1,

  auditStoragePrefix:
    "specula-business-audit-v01",

  auditEntity:
    "company_settings",

  maxAuditPaths: 100,

  auditEnabled: true,
};

// ============================================================
// 2. ERRORES
// ============================================================

export class SettingsIntegrationError extends Error {
  constructor(message, code = "SETTINGS_INTEGRATION_ERROR") {
    super(message);

    this.name = "SettingsIntegrationError";
    this.code = code;
  }
}

// ============================================================
// 3. VALIDACIÓN DEL CONTEXTO
// ============================================================

function normalizeCompanyId(companyId) {
  if (
    typeof companyId !== "string" ||
    !companyId.trim()
  ) {
    throw new SettingsIntegrationError(
      "Es obligatorio indicar una empresa.",
      "COMPANY_ID_REQUIRED"
    );
  }

  return companyId.trim();
}

function normalizeUserId(userId) {
  if (
    typeof userId !== "string" ||
    !userId.trim()
  ) {
    return null;
  }

  return userId.trim();
}

function createContext(options = {}) {
  const companyId = normalizeCompanyId(
    options.companyId
  );

  const userId = normalizeUserId(
    options.userId
  );

  return {
    companyId,
    userId,
    user: options.user || (
      userId
        ? { id: userId }
        : null
    ),
  };
}

// ============================================================
// 4. CLONACIÓN Y UTILIDADES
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

function isSensitivePath(path) {
  const sensitiveParts = [
    "password",
    "passwordhash",
    "token",
    "accesstoken",
    "refreshtoken",
    "secret",
    "apikey",
    "servicerolekey",
    "authorization",
    "creditcard",
    "cardnumber",
    "cvv",
    "iban",
    "bankaccount",
    "accountnumber",
  ];

  const normalized = String(path)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  return sensitiveParts.some(part =>
    normalized.includes(part)
  );
}

function collectChangedPaths(
  previous,
  next,
  prefix = "",
  output = []
) {
  if (output.length >= SETTINGS_INTEGRATION_CONFIG.maxAuditPaths) {
    return output;
  }

  if (
    isPlainObject(previous) &&
    isPlainObject(next)
  ) {
    const keys = new Set([
      ...Object.keys(previous),
      ...Object.keys(next),
    ]);

    for (const key of keys) {
      if (
        [
          "__proto__",
          "prototype",
          "constructor",
        ].includes(key)
      ) {
        continue;
      }

      const path = prefix
        ? `${prefix}.${key}`
        : key;

      if (isSensitivePath(path)) {
        output.push(`${path} [dato protegido]`);
        continue;
      }

      collectChangedPaths(
        previous[key],
        next[key],
        path,
        output
      );

      if (
        output.length >=
        SETTINGS_INTEGRATION_CONFIG.maxAuditPaths
      ) {
        break;
      }
    }

    return output;
  }

  if (JSON.stringify(previous) !== JSON.stringify(next)) {
    output.push(prefix || "configuration");
  }

  return output;
}

function sanitizePaths(paths) {
  return paths
    .filter(path => typeof path === "string")
    .slice(
      0,
      SETTINGS_INTEGRATION_CONFIG.maxAuditPaths
    );
}

// ============================================================
// 5. REGISTRO DE AUDITORÍA
// ============================================================

function getAuditStorageKey(companyId) {
  return (
    `${SETTINGS_INTEGRATION_CONFIG.auditStoragePrefix}:` +
    encodeURIComponent(companyId)
  );
}

function writeSettingsAudit({
  context,
  action = AUDIT_ACTIONS.CONFIGURATION,
  description,
  metadata = {},
  severity = "info",
  options = {},
}) {
  if (
    options.audit === false ||
    !SETTINGS_INTEGRATION_CONFIG.auditEnabled
  ) {
    return {
      success: true,
      skipped: true,
    };
  }

  try {
    const record = logAudit({
      action,

      category:
        AUDIT_CATEGORIES.CONFIGURATION,

      entity:
        SETTINGS_INTEGRATION_CONFIG.auditEntity,

      entityId:
        context.companyId,

      description,

      user: context.user,

      companyId:
        context.companyId,

      severity,

      metadata: {
        source: "settings-integration",
        integrationVersion:
          SETTINGS_INTEGRATION_CONFIG.version,
        userId: context.userId,
        ...metadata,
      },

      storageKey:
        getAuditStorageKey(context.companyId),
    });

    return {
      success: true,
      record,
    };
  } catch (error) {
    if (typeof options.onAuditError === "function") {
      try {
        options.onAuditError(error);
      } catch {
        // Un error del observador no debe interrumpir
        // una operación de configuración ya completada.
      }
    }

    return {
      success: false,
      error: error.message,
    };
  }
}

// ============================================================
// 6. LECTURA DE CONFIGURACIÓN
// ============================================================

export function getCompanySettings(companyId) {
  const context = createContext({ companyId });

  return getSettings(context.companyId);
}

export function getCompanySetting(
  companyId,
  path,
  fallback
) {
  const context = createContext({ companyId });

  return getSetting(
    path,
    fallback,
    context.companyId
  );
}

// ============================================================
// 7. ACTUALIZACIÓN GENERAL
// ============================================================

export function updateCompanySettings(
  companyId,
  changes,
  options = {}
) {
  const context = createContext({
    companyId,
    userId: options.userId,
    user: options.user,
  });

  if (!isPlainObject(changes)) {
    throw new SettingsIntegrationError(
      "Los cambios de configuración deben ser un objeto.",
      "INVALID_SETTINGS_CHANGES"
    );
  }

  const previous = getSettings(context.companyId);

  const updated = updateSettings(
    changes,
    context.companyId
  );

  const changedPaths = sanitizePaths(
    collectChangedPaths(previous, updated)
  );

  if (changedPaths.length > 0) {
    const audit = writeSettingsAudit({
      context,

      description:
        "Se ha actualizado la configuración de la empresa.",

      metadata: {
        operation: "update",
        changedPaths,
        changedCount: changedPaths.length,
      },

      options,
    });

    return {
      success: true,
      settings: updated,
      changedPaths,
      audit,
    };
  }

  return {
    success: true,
    settings: updated,
    changedPaths: [],
    audit: {
      success: true,
      skipped: true,
      reason: "no_changes",
    },
  };
}

// ============================================================
// 8. ACTUALIZACIÓN DE UNA PROPIEDAD
// ============================================================

export function setCompanySetting(
  companyId,
  path,
  value,
  options = {}
) {
  const context = createContext({
    companyId,
    userId: options.userId,
    user: options.user,
  });

  if (
    typeof path !== "string" ||
    !path.trim()
  ) {
    throw new SettingsIntegrationError(
      "La ruta de configuración no es válida.",
      "INVALID_SETTINGS_PATH"
    );
  }

  const previousValue = getSetting(
    path,
    undefined,
    context.companyId
  );

  const updated = setSetting(
    path,
    value,
    context.companyId
  );

  const audit = writeSettingsAudit({
    context,

    description:
      "Se ha modificado una propiedad de configuración.",

    metadata: {
      operation: "set",
      changedPaths: [
        isSensitivePath(path)
          ? `${path} [dato protegido]`
          : path,
      ],
      previousValueAvailable:
        previousValue !== undefined,
    },

    options,
  });

  return {
    success: true,
    settings: updated,
    path,
    audit,
  };
}

// ============================================================
// 9. RESTABLECIMIENTO
// ============================================================

export function resetCompanySettings(
  companyId,
  options = {}
) {
  const context = createContext({
    companyId,
    userId: options.userId,
    user: options.user,
  });

  const previous = getSettings(context.companyId);

  const updated = resetSettings(
    context.companyId
  );

  const changedPaths = sanitizePaths(
    collectChangedPaths(previous, updated)
  );

  const audit = writeSettingsAudit({
    context,

    description:
      "Se ha restablecido la configuración de la empresa.",

    severity: "warning",

    metadata: {
      operation: "reset",
      changedPaths,
      changedCount: changedPaths.length,
    },

    options,
  });

  return {
    success: true,
    settings: updated,
    audit,
  };
}

// ============================================================
// 10. GESTIÓN DE MÓDULOS
// ============================================================

export function getCompanyModule(
  companyId,
  moduleName
) {
  const context = createContext({ companyId });

  return getModuleSettings(
    moduleName,
    context.companyId
  );
}

export function isCompanyModuleEnabled(
  companyId,
  moduleName
) {
  const context = createContext({ companyId });

  return isModuleEnabled(
    moduleName,
    context.companyId
  );
}

export function getCompanyEnabledModules(companyId) {
  const context = createContext({ companyId });

  return getEnabledModules(context.companyId);
}

export function changeCompanyModule(
  companyId,
  moduleName,
  enabled,
  options = {}
) {
  const context = createContext({
    companyId,
    userId: options.userId,
    user: options.user,
  });

  if (
    typeof moduleName !== "string" ||
    !moduleName.trim()
  ) {
    throw new SettingsIntegrationError(
      "El nombre del módulo no es válido.",
      "INVALID_MODULE_NAME"
    );
  }

  const previous = isModuleEnabled(
    moduleName,
    context.companyId
  );

  const updated = setModuleEnabled(
    moduleName,
    Boolean(enabled),
    context.companyId
  );

  const changed = previous !== Boolean(enabled);

  const audit = changed
    ? writeSettingsAudit({
        context,

        description: Boolean(enabled)
          ? `Se ha activado el módulo ${moduleName}.`
          : `Se ha desactivado el módulo ${moduleName}.`,

        metadata: {
          operation: "module_change",
          moduleName,
          previousEnabled: previous,
          enabled: Boolean(enabled),
        },

        options,
      })
    : {
        success: true,
        skipped: true,
        reason: "no_changes",
      };

  return {
    success: true,
    module: moduleName,
    enabled: Boolean(enabled),
    settings: updated,
    audit,
  };
}

// ============================================================
// 11. CONFIGURACIÓN CONTABLE
// ============================================================

export function getCompanyVatRates(companyId) {
  const context = createContext({ companyId });

  return getVatRates(context.companyId);
}

export function changeCompanyVatRates(
  companyId,
  rates,
  options = {}
) {
  const context = createContext({
    companyId,
    userId: options.userId,
    user: options.user,
  });

  if (!Array.isArray(rates)) {
    throw new SettingsIntegrationError(
      "Los tipos de IVA deben ser una lista.",
      "INVALID_VAT_RATES"
    );
  }

  const previous = getVatRates(context.companyId);

  const updated = setVatRates(
    rates,
    context.companyId
  );

  const audit = writeSettingsAudit({
    context,

    description:
      "Se han actualizado los tipos de IVA.",

    severity: "warning",

    metadata: {
      operation: "vat_rates_update",
      previousCount: previous.length,
      newCount: updated.accounting.vatRates.length,
      rates: rates.map(rate => ({
        id: rate.id,
        name: rate.name,
        rate: rate.rate,
        active: rate.active !== false,
      })),
    },

    options,
  });

  return {
    success: true,
    settings: updated,
    audit,
  };
}

export function getCompanyRetentionRates(companyId) {
  const context = createContext({ companyId });

  return getRetentionRates(context.companyId);
}

// ============================================================
// 12. FORMATOS
// ============================================================

export function getCompanyCurrencyFormat(companyId) {
  const context = createContext({ companyId });

  return getCurrencyFormat(context.companyId);
}

export function getCompanyDateFormat(companyId) {
  const context = createContext({ companyId });

  return getDateFormat(context.companyId);
}

// ============================================================
// 13. IMPORTACIÓN Y EXPORTACIÓN
// ============================================================

export function exportCompanySettings(companyId) {
  const context = createContext({ companyId });

  return exportSettings(context.companyId);
}

export function importCompanySettings(
  companyId,
  backup,
  options = {}
) {
  const context = createContext({
    companyId,
    userId: options.userId,
    user: options.user,
  });

  const imported = importSettings(
    backup,
    context.companyId
  );

  const audit = writeSettingsAudit({
    context,

    description:
      "Se ha importado una copia de configuración.",

    severity: "warning",

    metadata: {
      operation: "import",
      backupVersion: backup.version ?? null,
    },

    options,
  });

  return {
    success: true,
    settings: imported,
    audit,
  };
}

// ============================================================
// 14. VALIDACIÓN E INFORMACIÓN
// ============================================================

export function validateCompanySettings(settings) {
  return validateSettings(settings);
}

export function getCompanySettingsInfo(companyId) {
  const context = createContext({ companyId });

  return getSettingsInfo(context.companyId);
}

// ============================================================
// 15. SUSCRIPCIÓN A CAMBIOS
// ============================================================

export function subscribeCompanySettings(
  companyId,
  callback
) {
  const context = createContext({ companyId });

  if (typeof callback !== "function") {
    throw new SettingsIntegrationError(
      "El callback debe ser una función.",
      "INVALID_CALLBACK"
    );
  }

  return subscribeSettings(detail => {
    if (
      !detail ||
      detail.companyId !== context.companyId
    ) {
      return;
    }

    callback({
      companyId: context.companyId,
      settings: detail.settings,
    });
  });
}

// ============================================================
// 16. FÁBRICA DE SERVICIO POR EMPRESA
// ============================================================

export function createSettingsIntegration({
  companyId,
  userId = null,
  user = null,
  onAuditError = null,
} = {}) {
  const context = createContext({
    companyId,
    userId,
    user,
  });

  const operationOptions = {
    userId: context.userId,
    user: context.user,
    onAuditError,
  };

  return {
    companyId: context.companyId,
    userId: context.userId,

    getAll() {
      return getCompanySettings(context.companyId);
    },

    get(path, fallback) {
      return getCompanySetting(
        context.companyId,
        path,
        fallback
      );
    },

    update(changes, options = {}) {
      return updateCompanySettings(
        context.companyId,
        changes,
        {
          ...operationOptions,
          ...options,
        }
      );
    },

    set(path, value, options = {}) {
      return setCompanySetting(
        context.companyId,
        path,
        value,
        {
          ...operationOptions,
          ...options,
        }
      );
    },

    reset(options = {}) {
      return resetCompanySettings(
        context.companyId,
        {
          ...operationOptions,
          ...options,
        }
      );
    },

    getModule(moduleName) {
      return getCompanyModule(
        context.companyId,
        moduleName
      );
    },

    isModuleEnabled(moduleName) {
      return isCompanyModuleEnabled(
        context.companyId,
        moduleName
      );
    },

    getEnabledModules() {
      return getCompanyEnabledModules(
        context.companyId
      );
    },

    setModule(moduleName, enabled, options = {}) {
      return changeCompanyModule(
        context.companyId,
        moduleName,
        enabled,
        {
          ...operationOptions,
          ...options,
        }
      );
    },

    getVatRates() {
      return getCompanyVatRates(
        context.companyId
      );
    },

    setVatRates(rates, options = {}) {
      return changeCompanyVatRates(
        context.companyId,
        rates,
        {
          ...operationOptions,
          ...options,
        }
      );
    },

    getRetentionRates() {
      return getCompanyRetentionRates(
        context.companyId
      );
    },

    getCurrencyFormat() {
      return getCompanyCurrencyFormat(
        context.companyId
      );
    },

    getDateFormat() {
      return getCompanyDateFormat(
        context.companyId
      );
    },

    validate(settings) {
      return validateCompanySettings(settings);
    },

    export() {
      return exportCompanySettings(
        context.companyId
      );
    },

    import(backup, options = {}) {
      return importCompanySettings(
        context.companyId,
        backup,
        {
          ...operationOptions,
          ...options,
        }
      );
    },

    getInfo() {
      return getCompanySettingsInfo(
        context.companyId
      );
    },

    subscribe(callback) {
      return subscribeCompanySettings(
        context.companyId,
        callback
      );
    },
  };
}

// ============================================================
// 17. COMPROBACIÓN DE SERVICIO
// ============================================================

export function isSettingsIntegration(value) {
  return Boolean(
    value &&
    typeof value.getAll === "function" &&
    typeof value.get === "function" &&
    typeof value.update === "function" &&
    typeof value.set === "function" &&
    typeof value.getInfo === "function"
  );
}

// ============================================================
// 18. EXPORTACIÓN PREDETERMINADA
// ============================================================

export default {
  SETTINGS_INTEGRATION_CONFIG,
  SettingsIntegrationError,

  createSettingsIntegration,
  isSettingsIntegration,

  getCompanySettings,
  getCompanySetting,
  updateCompanySettings,
  setCompanySetting,
  resetCompanySettings,

  getCompanyModule,
  isCompanyModuleEnabled,
  getCompanyEnabledModules,
  changeCompanyModule,

  getCompanyVatRates,
  changeCompanyVatRates,
  getCompanyRetentionRates,

  getCompanyCurrencyFormat,
  getCompanyDateFormat,

  exportCompanySettings,
  importCompanySettings,

  validateCompanySettings,
  getCompanySettingsInfo,
  subscribeCompanySettings,

  DEFAULT_SETTINGS,
};
