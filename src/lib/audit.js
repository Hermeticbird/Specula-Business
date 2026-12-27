
const APP_NAME = "SPECULA BUSINESS";
const AUDIT_VERSION = 1;

const AUDIT_STORAGE_KEY = "specula-business-audit-v01";
const MAX_RECORDS = 10000;
const MAX_VALUE_LENGTH = 20000;

// Campos que nunca deben guardarse en el registro de auditoría.
const SENSITIVE_KEYS = [
  "password",
  "password_hash",
  "token",
  "access_token",
  "refresh_token",
  "secret",
  "api_key",
  "apikey",
  "service_role_key",
  "stripe_secret",
  "authorization",
  "credit_card",
  "card_number",
  "cvv",
];

// Tipos de operaciones reconocidas.
export const AUDIT_ACTIONS = {
  CREATE: "CREATE",
  UPDATE: "UPDATE",
  DELETE: "DELETE",
  LOGIN: "LOGIN",
  LOGOUT: "LOGOUT",
  EXPORT: "EXPORT",
  IMPORT: "IMPORT",
  BACKUP: "BACKUP",
  RESTORE: "RESTORE",
  PAYMENT: "PAYMENT",
  INVOICE: "INVOICE",
  PERMISSION: "PERMISSION",
  CONFIGURATION: "CONFIGURATION",
  ACCESS: "ACCESS",
  ERROR: "ERROR",
  OTHER: "OTHER",
};

export const AUDIT_CATEGORIES = {
  SYSTEM: "SYSTEM",
  USERS: "USERS",
  COMPANIES: "COMPANIES",
  ACCOUNTING: "ACCOUNTING",
  INVOICES: "INVOICES",
  CUSTOMERS: "CUSTOMERS",
  SUPPLIERS: "SUPPLIERS",
  EXPENSES: "EXPENSES",
  INCOME: "INCOME",
  SECURITY: "SECURITY",
  BACKUPS: "BACKUPS",
  CONFIGURATION: "CONFIGURATION",
  GENERAL: "GENERAL",
};

function getStorage(storage) {
  const target = storage ?? globalThis.localStorage;

  if (!target) {
    throw new Error("El almacenamiento local no está disponible.");
  }

  return target;
}

function generateId() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `audit_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 12)}`;
}

function cloneValue(value) {
  if (value === undefined) return null;

  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return String(value);
  }
}

/**
 * Elimina información sensible antes de registrar
 * cualquier dato en el historial.
 */
function sanitizeValue(value, depth = 0) {
  if (depth > 10) {
    return "[MAX_DEPTH]";
  }

  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string") {
    return value.length > MAX_VALUE_LENGTH
      ? `${value.slice(0, MAX_VALUE_LENGTH)}...[TRUNCATED]`
      : value;
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, 500)
      .map((item) => sanitizeValue(item, depth + 1));
  }

  if (typeof value === "object") {
    const result = {};

    for (const [key, item] of Object.entries(value)) {
      const normalizedKey = key.toLowerCase();

      if (
        SENSITIVE_KEYS.some((sensitive) =>
          normalizedKey.includes(sensitive)
        )
      ) {
        result[key] = "[REDACTED]";
        continue;
      }

      result[key] = sanitizeValue(item, depth + 1);
    }

    return result;
  }

  return String(value);
}

/**
 * Construye la estructura inicial del registro.
 */
function createEmptyAuditLog() {
  return {
    application: APP_NAME,
    version: AUDIT_VERSION,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    records: [],
  };
}

/**
 * Valida la estructura general del historial.
 */
export function validateAuditLog(log) {
  const errors = [];

  if (!log || typeof log !== "object") {
    return {
      valid: false,
      errors: ["El registro no es un objeto válido."],
    };
  }

  if (log.application !== APP_NAME) {
    errors.push("La aplicación del registro no es válida.");
  }

  if (log.version !== AUDIT_VERSION) {
    errors.push("La versión del registro no es compatible.");
  }

  if (!Array.isArray(log.records)) {
    errors.push("No existe una lista válida de operaciones.");
  }

  if (
    Array.isArray(log.records) &&
    log.records.length > MAX_RECORDS
  ) {
    errors.push("El historial supera el límite permitido.");
  }

  if (Array.isArray(log.records)) {
    const ids = new Set();

    for (const record of log.records) {
      if (
        !record ||
        typeof record !== "object" ||
        typeof record.id !== "string" ||
        typeof record.action !== "string" ||
        typeof record.timestamp !== "string"
      ) {
        errors.push("Existe un registro con estructura incorrecta.");
        break;
      }

      if (ids.has(record.id)) {
        errors.push("Existen identificadores de auditoría duplicados.");
        break;
      }

      ids.add(record.id);

      if (Number.isNaN(Date.parse(record.timestamp))) {
        errors.push("Existe una fecha de auditoría incorrecta.");
        break;
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Recupera el historial existente.
 */
export function getAuditLog({
  storage,
  storageKey = AUDIT_STORAGE_KEY,
} = {}) {
  const target = getStorage(storage);
  const raw = target.getItem(storageKey);

  if (!raw) {
    return createEmptyAuditLog();
  }

  let log;

  try {
    log = JSON.parse(raw);
  } catch {
    throw new Error(
      "El historial de auditoría está dañado."
    );
  }

  const validation = validateAuditLog(log);

  if (!validation.valid) {
    throw new Error(
      `Historial inválido: ${validation.errors.join(" ")}`
    );
  }

  return log;
}

/**
 * Guarda el historial.
 */
function saveAuditLog(log, {
  storage,
  storageKey = AUDIT_STORAGE_KEY,
} = {}) {
  const target = getStorage(storage);

  const validation = validateAuditLog(log);

  if (!validation.valid) {
    throw new Error(
      `No se puede guardar el historial: ${validation.errors.join(" ")}`
    );
  }

  const updatedLog = {
    ...log,
    updatedAt: new Date().toISOString(),
  };

  try {
    target.setItem(
      storageKey,
      JSON.stringify(updatedLog)
    );
  } catch (error) {
    throw new Error(
      `No se pudo guardar la auditoría: ${error.message}`
    );
  }

  return updatedLog;
}

/**
 * Registra una operación empresarial.
 *
 * Ejemplo:
 *
 * logAudit({
 *   action: AUDIT_ACTIONS.CREATE,
 *   category: AUDIT_CATEGORIES.CUSTOMERS,
 *   entity: "customer",
 *   entityId: "123",
 *   description: "Nuevo cliente creado",
 *   user: { id: "1", name: "Administrador" }
 * });
 */
export function logAudit({
  action = AUDIT_ACTIONS.OTHER,
  category = AUDIT_CATEGORIES.GENERAL,
  entity = null,
  entityId = null,
  description = "",
  user = null,
  companyId = null,
  previousValue = null,
  newValue = null,
  metadata = {},
  severity = "INFO",
  storage,
  storageKey = AUDIT_STORAGE_KEY,
} = {}) {
  if (typeof action !== "string" || !action.trim()) {
    throw new Error("La operación debe tener un tipo válido.");
  }

  if (!description || typeof description !== "string") {
    throw new Error(
      "La operación debe incluir una descripción."
    );
  }

  const log = getAuditLog({
    storage,
    storageKey,
  });

  const record = {
    id: generateId(),

    application: APP_NAME,

    timestamp: new Date().toISOString(),

    action,
    category,

    severity,

    description: description.slice(0, 1000),

    entity,
    entityId: entityId == null ? null : String(entityId),

    user: user
      ? sanitizeValue({
          id: user.id ?? null,
          name: user.name ?? null,
          email: user.email ?? null,
          role: user.role ?? null,
        })
      : null,

    companyId:
      companyId == null ? null : String(companyId),

    previousValue: sanitizeValue(
      cloneValue(previousValue)
    ),

    newValue: sanitizeValue(
      cloneValue(newValue)
    ),

    metadata: sanitizeValue(metadata),
  };

  log.records.push(record);

  // Conservamos los registros más recientes.
  if (log.records.length > MAX_RECORDS) {
    log.records = log.records.slice(-MAX_RECORDS);
  }

  saveAuditLog(log, {
    storage,
    storageKey,
  });

  return record;
}

/**
 * Registra una creación.
 */
export function auditCreate(options = {}) {
  return logAudit({
    ...options,
    action: AUDIT_ACTIONS.CREATE,
  });
}

/**
 * Registra una modificación.
 */
export function auditUpdate(options = {}) {
  return logAudit({
    ...options,
    action: AUDIT_ACTIONS.UPDATE,
  });
}

/**
 * Registra una eliminación.
 */
export function auditDelete(options = {}) {
  return logAudit({
    ...options,
    action: AUDIT_ACTIONS.DELETE,
  });
}

/**
 * Registra un movimiento económico.
 */
export function auditFinancialOperation(options = {}) {
  return logAudit({
    ...options,
    action: options.action ?? AUDIT_ACTIONS.PAYMENT,
    category:
      options.category ?? AUDIT_CATEGORIES.ACCOUNTING,
  });
}

/**
 * Registra un cambio de permisos.
 */
export function auditPermissionChange(options = {}) {
  return logAudit({
    ...options,
    action: AUDIT_ACTIONS.PERMISSION,
    category: AUDIT_CATEGORIES.SECURITY,
  });
}

/**
 * Registra una operación de respaldo.
 */
export function auditBackupOperation(options = {}) {
  return logAudit({
    ...options,
    action: options.action ?? AUDIT_ACTIONS.BACKUP,
    category: AUDIT_CATEGORIES.BACKUPS,
  });
}

/**
 * Busca registros aplicando filtros.
 *
 * Filtros disponibles:
 * - action
 * - category
 * - userId
 * - companyId
 * - entity
 * - entityId
 * - severity
 * - from
 * - to
 * - search
 * - limit
 */
export function searchAudit(filters = {}, options = {}) {
  const log = getAuditLog(options);

  let records = [...log.records];

  if (filters.action) {
    records = records.filter(
      (item) => item.action === filters.action
    );
  }

  if (filters.category) {
    records = records.filter(
      (item) => item.category === filters.category
    );
  }

  if (filters.userId) {
    records = records.filter(
      (item) => item.user?.id === filters.userId
    );
  }

  if (filters.companyId) {
    records = records.filter(
      (item) => item.companyId === String(filters.companyId)
    );
  }

  if (filters.entity) {
    records = records.filter(
      (item) => item.entity === filters.entity
    );
  }

  if (filters.entityId) {
    records = records.filter(
      (item) => item.entityId === String(filters.entityId)
    );
  }

  if (filters.severity) {
    records = records.filter(
      (item) => item.severity === filters.severity
    );
  }

  if (filters.from) {
    const from = new Date(filters.from).getTime();

    records = records.filter(
      (item) => Date.parse(item.timestamp) >= from
    );
  }

  if (filters.to) {
    const to = new Date(filters.to).getTime();

    records = records.filter(
      (item) => Date.parse(item.timestamp) <= to
    );
  }

  if (filters.search) {
    const term = String(filters.search).toLowerCase();

    records = records.filter((item) =>
      [
        item.description,
        item.action,
        item.category,
        item.entity,
        item.entityId,
        item.user?.name,
        item.user?.email,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(term)
        )
    );
  }

  records.sort(
    (a, b) =>
      Date.parse(b.timestamp) - Date.parse(a.timestamp)
  );

  const total = records.length;

  if (filters.limit != null) {
    const limit = Math.max(
      0,
      Math.min(10000, Number(filters.limit) || 0)
    );

    records = records.slice(0, limit);
  }

  return {
    total,
    returned: records.length,
    records,
  };
}

/**
 * Obtiene estadísticas del historial.
 */
export function getAuditStatistics(options = {}) {
  const log = getAuditLog(options);
  const records = log.records;

  const byAction = {};
  const byCategory = {};
  const bySeverity = {};

  for (const record of records) {
    byAction[record.action] =
      (byAction[record.action] ?? 0) + 1;

    byCategory[record.category] =
      (byCategory[record.category] ?? 0) + 1;

    bySeverity[record.severity] =
      (bySeverity[record.severity] ?? 0) + 1;
  }

  return {
    total: records.length,
    firstRecord: records[0]?.timestamp ?? null,
    lastRecord:
      records[records.length - 1]?.timestamp ?? null,
    byAction,
    byCategory,
    bySeverity,
  };
}

/**
 * Exporta el historial completo en JSON.
 */
export function exportAuditLog(options = {}) {
  const log = getAuditLog(options);

  return {
    format: "SPECULA_BUSINESS_AUDIT",
    version: AUDIT_VERSION,
    exportedAt: new Date().toISOString(),
    application: APP_NAME,
    records: log.records,
    statistics: getAuditStatistics(options),
  };
}

/**
 * Descarga el historial en el ordenador.
 */
export function downloadAuditLog(options = {}) {
  const data = exportAuditLog(options);

  const blob = new Blob(
    [JSON.stringify(data, null, 2)],
    { type: "application/json;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;

  link.download =
    `SPECULA_AUDIT_${new Date()
      .toISOString()
      .replace(/:/g, "-")}.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  return {
    success: true,
    filename: link.download,
  };
}

/**
 * Elimina el historial solamente mediante confirmación.
 *
 * La eliminación también debe quedar documentada
 * por el sistema externo cuando exista backend.
 */
export function clearAuditLog({
  confirmed = false,
  storage,
  storageKey = AUDIT_STORAGE_KEY,
} = {}) {
  if (!confirmed) {
    throw new Error(
      "Debes confirmar expresamente la eliminación."
    );
  }

  const target = getStorage(storage);

  target.setItem(
    storageKey,
    JSON.stringify(createEmptyAuditLog())
  );

  return {
    success: true,
    clearedAt: new Date().toISOString(),
  };
}

/**
 * Identifica las claves de almacenamiento utilizadas.
 */
export const AUDIT_CONFIG = {
  APP_NAME,
  AUDIT_VERSION,
  AUDIT_STORAGE_KEY,
  MAX_RECORDS,
};
