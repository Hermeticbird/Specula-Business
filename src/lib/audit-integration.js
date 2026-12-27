
/**
 * SPECULA BUSINESS
 * Audit Integration Layer
 *
 * Integra la auditoría con la capa central de base de datos.
 *
 * Responsabilidades:
 * - Registrar operaciones CRUD.
 * - Separar auditorías por empresa.
 * - Utilizar el mismo adaptador de almacenamiento.
 * - Conservar valores anteriores y posteriores.
 * - Evitar registros duplicados de auditoría.
 * - No ocultar errores de lectura previos a operaciones destructivas.
 * - Mantener compatibilidad con la futura migración a Supabase.
 *
 * IMPORTANTE:
 * Esta capa no sustituye la auditoría del backend.
 * La auditoría definitiva deberá registrarse también en servidor.
 */

import { createDatabase } from "./database.js";

import {
  getStorage,
} from "./storage.js";

import {
  logAudit,
  AUDIT_ACTIONS,
  AUDIT_CATEGORIES,
} from "./audit.js";

/* -------------------------------------------------------
   CONFIGURACIÓN
------------------------------------------------------- */

export const AUDIT_INTEGRATION_CONFIG = {
  APP_NAME: "SPECULA BUSINESS",
  VERSION: 1,

  DEFAULT_ENABLED: true,

  AUDIT_STORAGE_PREFIX: "specula-business-audit-v01",

  EXCLUDED_TABLES: [
    "audit",
    "audit_log",
    "audit_logs",
  ],

  MAX_DETAIL_LENGTH: 12000,
  MAX_DESCRIPTION_LENGTH: 500,

  MAX_BULK_AUDIT_RECORDS: 500,

  SENSITIVE_FIELDS: [
    "password",
    "password_hash",
    "passwordhash",
    "token",
    "access_token",
    "refresh_token",
    "secret",
    "api_key",
    "apikey",
    "authorization",
    "service_role_key",
    "stripe_secret_key",
    "webhook_secret",
    "private_key",
    "card_number",
    "cardnumber",
    "cvv",
    "cvc",
    "iban",
    "account_number",
    "bank_account_number",
    "numero_cuenta",
    "cuenta_bancaria",
  ],
};

/* -------------------------------------------------------
   ERRORES
------------------------------------------------------- */

export class AuditIntegrationError extends Error {
  constructor(
    message,
    code = "AUDIT_INTEGRATION_ERROR",
    details = null
  ) {
    super(message);

    this.name = "AuditIntegrationError";
    this.code = code;
    this.details = details;
  }
}

/* -------------------------------------------------------
   IDENTIFICACIÓN DE CONEXIONES
------------------------------------------------------- */

const AUDITED_DATABASE_MARKER =
  "__SPECULA_AUDITED_DATABASE__";

const auditedConnections = new WeakSet();

/* -------------------------------------------------------
   CATEGORÍAS POR TABLA
------------------------------------------------------- */

const TABLE_CATEGORIES = {
  customers: AUDIT_CATEGORIES.CUSTOMERS,
  clients: AUDIT_CATEGORIES.CUSTOMERS,

  suppliers: AUDIT_CATEGORIES.SUPPLIERS,

  invoices: AUDIT_CATEGORIES.INVOICES,
  invoice_items: AUDIT_CATEGORIES.INVOICES,

  expenses: AUDIT_CATEGORIES.EXPENSES,
  income: AUDIT_CATEGORIES.INCOME,

  payments: AUDIT_CATEGORIES.ACCOUNTING,
  accounting: AUDIT_CATEGORIES.ACCOUNTING,

  bank_accounts: AUDIT_CATEGORIES.ACCOUNTING,
  bank_movements: AUDIT_CATEGORIES.ACCOUNTING,

  employees: AUDIT_CATEGORIES.USERS,
  technicians: AUDIT_CATEGORIES.USERS,
  payroll: AUDIT_CATEGORIES.ACCOUNTING,

  settings: AUDIT_CATEGORIES.CONFIGURATION,

  documents: AUDIT_CATEGORIES.GENERAL,
  projects: AUDIT_CATEGORIES.GENERAL,
  inventory: AUDIT_CATEGORIES.GENERAL,
  commercial: AUDIT_CATEGORIES.GENERAL,
  taxes: AUDIT_CATEGORIES.ACCOUNTING,

  audit: AUDIT_CATEGORIES.SECURITY,
  audit_log: AUDIT_CATEGORIES.SECURITY,
  audit_logs: AUDIT_CATEGORIES.SECURITY,
};

/* -------------------------------------------------------
   ETIQUETAS DE OPERACIONES
------------------------------------------------------- */

const ACTION_LABELS = {
  INSERT: "Creación de registro",
  INSERT_MANY: "Creación masiva de registros",

  UPDATE: "Modificación de registro",
  UPDATE_MANY: "Modificación masiva de registros",

  DELETE: "Eliminación lógica",
  HARD_DELETE: "Eliminación definitiva",

  RESTORE: "Restauración de registro",
  CLEAR_TABLE: "Vaciado de tabla",

  LOGIN: "Inicio de sesión",
  LOGOUT: "Cierre de sesión",

  EXPORT: "Exportación de datos",
  IMPORT: "Importación de datos",

  PAYMENT: "Operación de pago",
  INVOICE: "Operación de facturación",

  PERMISSION: "Modificación de permisos",
  CONFIGURATION: "Modificación de configuración",

  BACKUP: "Operación de copia de seguridad",
  ERROR: "Error",

  ACCESS: "Acceso",
  OTHER: "Operación del sistema",
};

/* -------------------------------------------------------
   UTILIDADES
------------------------------------------------------- */

function timestamp() {
  return new Date().toISOString();
}

function cloneValue(value) {
  if (value === undefined) return undefined;

  try {
    return structuredClone(value);
  } catch {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch (error) {
      throw new AuditIntegrationError(
        "No se han podido copiar los datos de auditoría.",
        "AUDIT_CLONE_ERROR",
        error
      );
    }
  }
}

function normalizeCompanyId(companyId) {
  if (
    typeof companyId !== "string" ||
    !companyId.trim()
  ) {
    throw new AuditIntegrationError(
      "La auditoría necesita un identificador de empresa.",
      "INVALID_COMPANY"
    );
  }

  return companyId.trim();
}

function normalizeTableName(tableName) {
  if (
    typeof tableName !== "string" ||
    !/^[a-zA-Z0-9_-]+$/.test(tableName)
  ) {
    throw new AuditIntegrationError(
      "El nombre de la tabla no es válido.",
      "INVALID_TABLE"
    );
  }

  return tableName;
}

function isExcludedTable(tableName) {
  return AUDIT_INTEGRATION_CONFIG.EXCLUDED_TABLES.includes(
    tableName
  );
}

function getAuditStorageKey(companyId) {
  const validCompanyId = normalizeCompanyId(companyId);

  return [
    AUDIT_INTEGRATION_CONFIG.AUDIT_STORAGE_PREFIX,
    encodeURIComponent(validCompanyId),
  ].join(":");
}

function getUserFromOptions(options = {}) {
  const context = options.context || {};

  return (
    context.user ||
    context.profile ||
    context.currentUser ||
    options.user ||
    null
  );
}

function getUserId(user) {
  if (!user || typeof user !== "object") {
    return null;
  }

  return (
    user.id ||
    user.userId ||
    user.uid ||
    null
  );
}

function truncateText(value, maximum) {
  const text = String(value ?? "");

  if (text.length <= maximum) {
    return text;
  }

  return `${text.slice(0, maximum - 3)}...`;
}

/* -------------------------------------------------------
   SANITIZACIÓN
------------------------------------------------------- */

/**
 * Oculta datos sensibles antes de enviarlos
 * al registro de auditoría.
 */

export function sanitizeAuditData(
  value,
  {
    maxDepth = 10,
    currentDepth = 0,
    seen = new WeakSet(),
  } = {}
) {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return truncateText(
      value,
      AUDIT_INTEGRATION_CONFIG.MAX_DETAIL_LENGTH
    );
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (typeof value !== "object") {
    return String(value);
  }

  if (currentDepth >= maxDepth) {
    return "[PROFUNDIDAD MÁXIMA]";
  }

  if (seen.has(value)) {
    return "[REFERENCIA CIRCULAR]";
  }

  seen.add(value);

  if (Array.isArray(value)) {
    return value
      .slice(0, AUDIT_INTEGRATION_CONFIG.MAX_BULK_AUDIT_RECORDS)
      .map((item) =>
        sanitizeAuditData(item, {
          maxDepth,
          currentDepth: currentDepth + 1,
          seen,
        })
      );
  }

  const result = {};

  for (const [key, item] of Object.entries(value)) {
    const normalizedKey = key
      .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
      .toLowerCase();

    const sensitive = (
      AUDIT_INTEGRATION_CONFIG.SENSITIVE_FIELDS.some(
        (field) =>
          normalizedKey.includes(
            field.replace(/-/g, "_")
          )
      )
    );

    if (sensitive) {
      result[key] = "[DATO PROTEGIDO]";
      continue;
    }

    result[key] = sanitizeAuditData(item, {
      maxDepth,
      currentDepth: currentDepth + 1,
      seen,
    });
  }

  return result;
}

/* -------------------------------------------------------
   RESOLUCIÓN DE ACCIONES
------------------------------------------------------- */

export function resolveAuditAction(operation) {
  const normalized = String(operation || "OTHER")
    .trim()
    .toUpperCase();

  const mapping = {
    INSERT: AUDIT_ACTIONS.CREATE,
    INSERT_MANY: AUDIT_ACTIONS.CREATE,

    UPDATE: AUDIT_ACTIONS.UPDATE,
    UPDATE_MANY: AUDIT_ACTIONS.UPDATE,

    DELETE: AUDIT_ACTIONS.DELETE,
    HARD_DELETE: AUDIT_ACTIONS.DELETE,

    RESTORE: AUDIT_ACTIONS.RESTORE,
    CLEAR_TABLE: AUDIT_ACTIONS.DELETE,

    LOGIN: AUDIT_ACTIONS.LOGIN,
    LOGOUT: AUDIT_ACTIONS.LOGOUT,

    EXPORT: AUDIT_ACTIONS.EXPORT,
    IMPORT: AUDIT_ACTIONS.IMPORT,

    PAYMENT: AUDIT_ACTIONS.PAYMENT,
    INVOICE: AUDIT_ACTIONS.INVOICE,

    PERMISSION: AUDIT_ACTIONS.PERMISSION,
    CONFIGURATION: AUDIT_ACTIONS.CONFIGURATION,

    BACKUP: AUDIT_ACTIONS.BACKUP,
    ERROR: AUDIT_ACTIONS.ERROR,

    ACCESS: AUDIT_ACTIONS.ACCESS,
    OTHER: AUDIT_ACTIONS.OTHER,
  };

  return mapping[normalized] || AUDIT_ACTIONS.OTHER;
}

function getActionLabel(operation) {
  return ACTION_LABELS[operation] || ACTION_LABELS.OTHER;
}

/* -------------------------------------------------------
   CONTEXTO DE AUDITORÍA
------------------------------------------------------- */

function createContext(options = {}) {
  const companyId = normalizeCompanyId(
    options.companyId ||
    options.context?.companyId
  );

  const user = getUserFromOptions(options);

  return {
    companyId,
    user,
    userId: getUserId(user),

    source: options.source || "SPECULA_BUSINESS",

    enabled:
      options.enabled !== undefined
        ? options.enabled === true
        : AUDIT_INTEGRATION_CONFIG.DEFAULT_ENABLED,

    storage: options.storage || null,

    auditWriter: options.auditWriter || logAudit,

    onAuditError:
      typeof options.onAuditError === "function"
        ? options.onAuditError
        : null,
  };
}

/* -------------------------------------------------------
   ESCRITURA DE AUDITORÍA
------------------------------------------------------- */

/**
 * Registra un evento en el historial independiente
 * de la empresa correspondiente.
 *
 * La clave de almacenamiento se genera por empresa.
 */

export function writeAuditEvent(event, options = {}) {
  const context = createContext(options);

  if (!context.enabled) {
    return {
      success: false,
      skipped: true,
      reason: "AUDIT_DISABLED",
    };
  }

  const writer = context.auditWriter;

  if (typeof writer !== "function") {
    throw new AuditIntegrationError(
      "El escritor de auditoría no es válido.",
      "INVALID_AUDIT_WRITER"
    );
  }

  const storage = getStorage(context.storage);

  const storageKey = getAuditStorageKey(
    context.companyId
  );

  const payload = {
    action: resolveAuditAction(event.operation || event.action),

    category:
      event.category ||
      TABLE_CATEGORIES[event.table] ||
      AUDIT_CATEGORIES.GENERAL,

    entity:
      event.entity ||
      event.table ||
      "system",

    entityId:
      event.entityId === undefined
        ? null
        : String(event.entityId),

    description: truncateText(
      event.description ||
      getActionLabel(event.operation || event.action),
      AUDIT_INTEGRATION_CONFIG.MAX_DESCRIPTION_LENGTH
    ),

    user: event.user || context.user,

    companyId: context.companyId,

    previousValue: sanitizeAuditData(
      event.previousValue ?? null
    ),

    newValue: sanitizeAuditData(
      event.newValue ?? null
    ),

    metadata: sanitizeAuditData({
      application: AUDIT_INTEGRATION_CONFIG.APP_NAME,
      version: AUDIT_INTEGRATION_CONFIG.VERSION,
      source: context.source,
      operation: event.operation || event.action || "OTHER",
      table: event.table || null,
      userId: context.userId,
      timestamp: timestamp(),
      ...(event.metadata || {}),
    }),

    severity: event.severity || "info",

    // Se transmite el adaptador real de la base de datos.
    storage,

    // Cada empresa tiene su propio historial.
    storageKey,
  };

  return writer(payload);
}

/* -------------------------------------------------------
   EMISIÓN SEGURA DE EVENTOS
------------------------------------------------------- */

/**
 * La escritura de auditoría se realiza después
 * de completar la operación de negocio.
 *
 * Si falla la auditoría local, se notifica el error,
 * pero no se presenta como fallida una operación
 * de negocio que ya se ha guardado correctamente.
 */

async function emitAudit(event, options = {}) {
  const context = createContext(options);

  if (!context.enabled) {
    return null;
  }

  try {
    return await writeAuditEvent(event, options);
  } catch (error) {
    if (context.onAuditError) {
      try {
        context.onAuditError(error, event);
      } catch {
        // El callback de error no debe interrumpir el flujo.
      }
    } else {
      console.error(
        "[SPECULA AUDIT] No se ha podido registrar el evento:",
        error
      );
    }

    return {
      success: false,
      error,
    };
  }
}

/* -------------------------------------------------------
   CREACIÓN DE BASE DE DATOS AUDITADA
------------------------------------------------------- */

/**
 * Crea una conexión de base de datos con auditoría.
 *
 * Ejemplo:
 *
 * const db = auditedDatabaseForCompany("empresa-123");
 *
 * const customers = db.table("customers");
 *
 * await customers.insert({
 *   name: "Cliente de prueba"
 * });
 */

export function createAuditedDatabase(options = {}) {
  const context = createContext(options);

  const adapter = getStorage(context.storage);

  const database = createDatabase({
    companyId: context.companyId,
    storage: adapter,
    readOnly: options.readOnly === true,
    onChange: options.onChange || null,
  });

  const auditOptions = {
    companyId: context.companyId,
    context: {
      ...(options.context || {}),
      companyId: context.companyId,
      user: context.user,
    },
    user: context.user,
    storage: adapter,
    source: context.source,
    enabled: context.enabled,
    auditWriter: context.auditWriter,
    onAuditError: context.onAuditError,
  };

  /* -----------------------------------------------------
     LECTURA PREVIA
  ----------------------------------------------------- */

  /**
   * Obtiene el registro antes de una operación destructiva.
   *
   * No oculta errores de lectura: si no podemos recuperar
   * el estado anterior, no ejecutamos la eliminación.
   */

  async function getPrevious(originalTable, id) {
    return originalTable.getById(id, {
      includeDeleted: true,
    });
  }

  /* -----------------------------------------------------
     ENVOLTURA DE TABLAS
  ----------------------------------------------------- */

  function auditedTable(tableName) {
    const validTable = normalizeTableName(tableName);

    const originalTable = database.table(validTable);

    // Evita registrar la auditoría dentro de la propia auditoría.
    if (isExcludedTable(validTable)) {
      return originalTable;
    }

    /* -----------------------------------------------
       INSERT
    ----------------------------------------------- */

    async function insert(input, operationOptions = {}) {
      const result = await originalTable.insert(
        input,
        operationOptions
      );

      await emitAudit(
        {
          operation: "INSERT",
          table: validTable,
          entityId: result?.record?.id ?? null,
          description: `Creación de registro en ${validTable}.`,
          previousValue: null,
          newValue: result?.record ?? input,
          metadata: operationOptions.metadata || {},
        },
        auditOptions
      );

      return result;
    }

    /* -----------------------------------------------
       INSERT MANY
    ----------------------------------------------- */

    async function insertMany(inputs, operationOptions = {}) {
      const result = await originalTable.insertMany(
        inputs,
        operationOptions
      );

      // database.js devuelve [] cuando no hay registros.
      if (Array.isArray(result) && result.length === 0) {
        return result;
      }

      const records = result?.records || [];

      if (records.length > 0) {
        await emitAudit(
          {
            operation: "INSERT_MANY",
            table: validTable,
            description: `Creación de ${records.length} registros en ${validTable}.`,
            previousValue: null,
            newValue: records,
            metadata: {
              ...(operationOptions.metadata || {}),
              affectedRecords: records.length,
              recordIds: records.map((record) => record.id),
            },
          },
          auditOptions
        );
      }

      return result;
    }

    /* -----------------------------------------------
       UPDATE
    ----------------------------------------------- */

    async function update(id, updater, operationOptions = {}) {
      const result = await originalTable.update(
        id,
        updater,
        operationOptions
      );

      await emitAudit(
        {
          operation: "UPDATE",
          table: validTable,
          entityId: id,
          description: `Modificación de registro en ${validTable}.`,
          previousValue: result?.previous ?? null,
          newValue: result?.record ?? null,
          metadata: operationOptions.metadata || {},
        },
        auditOptions
      );

      return result;
    }

    /* -----------------------------------------------
       UPDATE MANY
    ----------------------------------------------- */

    async function updateMany(
      predicate,
      updater,
      operationOptions = {}
    ) {
      const before = await originalTable.getAll();

      const result = await originalTable.updateMany(
        predicate,
        updater,
        operationOptions
      );

      const updatedCount = result?.updatedCount || 0;

      if (updatedCount > 0) {
        const after = await originalTable.getAll();

        const previousById = new Map(
          before.map((record) => [
            String(record.id),
            record,
          ])
        );

        const changedIds = [];

        for (const record of after) {
          const previous = previousById.get(
            String(record.id)
          );

          if (
            previous &&
            JSON.stringify(previous) !== JSON.stringify(record)
          ) {
            changedIds.push(String(record.id));
          }
        }

        await emitAudit(
          {
            operation: "UPDATE_MANY",
            table: validTable,
            description: `Modificación masiva de ${updatedCount} registros en ${validTable}.`,
            previousValue: {
              affectedRecordIds: changedIds,
              affectedRecords: updatedCount,
            },
            newValue: {
              affectedRecordIds: changedIds,
              affectedRecords: updatedCount,
            },
            metadata: {
              ...(operationOptions.metadata || {}),
              updatedCount,
            },
          },
          auditOptions
        );
      }

      return result;
    }

    /* -----------------------------------------------
       REMOVE
    ----------------------------------------------- */

    async function remove(id, operationOptions = {}) {
      // La lectura previa debe completarse antes de eliminar.
      const previous = await getPrevious(originalTable, id);

      const result = await originalTable.remove(
        id,
        operationOptions
      );

      await emitAudit(
        {
          operation: result?.hardDelete
            ? "HARD_DELETE"
            : "DELETE",

          table: validTable,

          entityId: id,

          description: result?.hardDelete
            ? `Eliminación definitiva de un registro en ${validTable}.`
            : `Eliminación lógica de un registro en ${validTable}.`,

          previousValue: previous,

          newValue: result?.hardDelete
            ? null
            : {
                id,
                deleted: true,
              },

          severity: result?.hardDelete
            ? "warning"
            : "info",

          metadata: {
            ...(operationOptions.metadata || {}),
            hardDelete: result?.hardDelete === true,
          },
        },
        auditOptions
      );

      return result;
    }

    /* -----------------------------------------------
       RESTORE
    ----------------------------------------------- */

    async function restore(id, operationOptions = {}) {
      const previous = await getPrevious(originalTable, id);

      const result = await originalTable.restore(
        id,
        operationOptions
      );

      if (!result?.alreadyActive) {
        await emitAudit(
          {
            operation: "RESTORE",
            table: validTable,
            entityId: id,
            description: `Restauración de un registro en ${validTable}.`,
            previousValue: previous,
            newValue: result?.record ?? null,
            metadata: operationOptions.metadata || {},
          },
          auditOptions
        );
      }

      return result;
    }

    /* -----------------------------------------------
       CLEAR
    ----------------------------------------------- */

    async function clear(operationOptions = {}) {
      // Se obtiene el estado anterior antes de vaciar la tabla.
      const previousRecords = await originalTable.getAll({
        includeDeleted: true,
      });

      const result = await originalTable.clear(
        operationOptions
      );

      const affectedRecords =
        result?.affectedRecords ?? previousRecords.length;

      if (affectedRecords > 0) {
        await emitAudit(
          {
            operation: "CLEAR_TABLE",
            table: validTable,

            description: `Vaciado de la tabla ${validTable}.`,

            previousValue: {
              affectedRecords,
              recordIds: previousRecords
                .slice(
                  0,
                  AUDIT_INTEGRATION_CONFIG.MAX_BULK_AUDIT_RECORDS
                )
                .map((record) => record.id),
            },

            newValue: {
              affectedRecords,
              hardDelete: operationOptions.hardDelete === true,
            },

            severity: "warning",

            metadata: {
              ...(operationOptions.metadata || {}),
              affectedRecords,
              hardDelete: operationOptions.hardDelete === true,
            },
          },
          auditOptions
        );
      }

      return result;
    }

    /* -----------------------------------------------
       INTERFAZ AUDITADA
    ----------------------------------------------- */

    return {
      name: validTable,

      insert,
      insertMany,

      update,
      updateMany,

      remove,
      restore,

      clear,

      // Lecturas delegadas sin modificar su comportamiento.
      getAll: (...args) => originalTable.getAll(...args),

      getById: (...args) => originalTable.getById(...args),

      find: (...args) => originalTable.find(...args),

      findOne: (...args) => originalTable.findOne(...args),

      count: (...args) => originalTable.count(...args),
    };
  }

  /* -----------------------------------------------------
     CONEXIÓN AUDITADA
  ----------------------------------------------------- */

  const auditedDatabase = {
    companyId: database.companyId,

    readOnly: database.readOnly,

    [AUDITED_DATABASE_MARKER]: true,

    table: auditedTable,

    ping: (...args) => database.ping(...args),

    getTables: (...args) => database.getTables(...args),

    describe: (...args) => database.describe(...args),

    audit: {
      /**
       * Permite escribir un evento personalizado.
       *
       * Ejemplo:
       * db.audit.custom({
       *   action: "PAYMENT",
       *   description: "Pago registrado"
       * });
       */

      custom: (event) =>
        writeAuditEvent(
          {
            ...event,
            operation: event.operation || event.action || "OTHER",
          },
          auditOptions
        ),

      getStorageKey: () =>
        getAuditStorageKey(context.companyId),

      get enabled() {
        return context.enabled;
      },
    },
  };

  auditedConnections.add(auditedDatabase);

  return auditedDatabase;
}

/* -------------------------------------------------------
   CONEXIÓN RÁPIDA POR EMPRESA
------------------------------------------------------- */

export function auditedDatabaseForCompany(
  companyId,
  options = {}
) {
  return createAuditedDatabase({
    ...options,
    companyId,
  });
}

/* -------------------------------------------------------
   UTILIDADES PÚBLICAS
------------------------------------------------------- */

/**
 * Comprueba si una conexión está auditada.
 */

export function isAuditedDatabase(value) {
  return Boolean(
    value &&
    typeof value === "object" &&
    (
      auditedConnections.has(value) ||
      value[AUDITED_DATABASE_MARKER] === true
    )
  );
}

/**
 * Devuelve las categorías asignadas a las tablas.
 */

export function getAuditTableCategories() {
  return {
    ...TABLE_CATEGORIES,
  };
}

/**
 * Devuelve las operaciones que reconoce la integración.
 */

export function getAuditedOperations() {
  return {
    ...ACTION_LABELS,
  };
}

/**
 * Devuelve información de configuración.
 */

export function getAuditIntegrationInfo() {
  return {
    application: AUDIT_INTEGRATION_CONFIG.APP_NAME,

    version: AUDIT_INTEGRATION_CONFIG.VERSION,

    enabledByDefault:
      AUDIT_INTEGRATION_CONFIG.DEFAULT_ENABLED,

    excludedTables: [
      ...AUDIT_INTEGRATION_CONFIG.EXCLUDED_TABLES,
    ],

    supportedOperations: Object.keys(ACTION_LABELS),

    companyIsolation: true,

    sharedStorageAdapter: true,

    backendAuditRequired: true,
  };
}

/* -------------------------------------------------------
   EXPORTACIÓN PREDETERMINADA
------------------------------------------------------- */

export default {
  createAuditedDatabase,
  auditedDatabaseForCompany,

  isAuditedDatabase,

  writeAuditEvent,
  resolveAuditAction,
  sanitizeAuditData,

  getAuditTableCategories,
  getAuditedOperations,
  getAuditIntegrationInfo,

  AUDIT_INTEGRATION_CONFIG,
};
