
/**
 * SPECULA BUSINESS
 * Database Access Layer
 *
 * Capa central de acceso a datos.
 *
 * Funciones:
 * - CRUD de registros.
 * - Separación por empresa.
 * - Identificadores únicos.
 * - Fechas de creación y modificación.
 * - Eliminación lógica o definitiva.
 * - Búsqueda y filtrado.
 * - Operaciones masivas.
 * - Preparación para Supabase.
 *
 * IMPORTANTE:
 * Esta versión utiliza el adaptador local.
 * La seguridad definitiva corresponde al backend y RLS.
 */

import {
  readData,
  readDataEnvelope,
  writeData,
  getStorage,
  StorageError,
} from "./storage.js";

/* -------------------------------------------------------
   CONFIGURACIÓN
------------------------------------------------------- */

export const DATABASE_CONFIG = {
  APP_NAME: "SPECULA BUSINESS",
  VERSION: 1,

  DEFAULT_TABLES: [
    "customers",
    "suppliers",
    "invoices",
    "invoice_items",
    "expenses",
    "income",
    "payments",
    "employees",
    "technicians",
    "projects",
    "accounting",
    "bank_accounts",
    "bank_movements",
    "inventory",
    "documents",
    "taxes",
    "payroll",
    "settings",
    "commercial",
  ],

  MAX_RECORDS_PER_TABLE: 100000,
  MAX_ID_LENGTH: 200,
};

/* -------------------------------------------------------
   ERRORES
------------------------------------------------------- */

export class DatabaseError extends Error {
  constructor(message, code = "DATABASE_ERROR", details = null) {
    super(message);
    this.name = "DatabaseError";
    this.code = code;
    this.details = details;
  }
}

/* -------------------------------------------------------
   VALIDACIONES
------------------------------------------------------- */

function validateCompanyId(companyId) {
  if (
    typeof companyId !== "string" ||
    !companyId.trim()
  ) {
    throw new DatabaseError(
      "Es necesario identificar la empresa.",
      "INVALID_COMPANY"
    );
  }

  return companyId.trim();
}

function validateTable(table) {
  if (
    typeof table !== "string" ||
    !/^[a-zA-Z0-9_-]+$/.test(table) ||
    table.length > 80
  ) {
    throw new DatabaseError(
      "El nombre de la tabla no es válido.",
      "INVALID_TABLE"
    );
  }

  return table;
}

function validateRecordId(id) {
  if (
    id === undefined ||
    id === null ||
    String(id).trim() === "" ||
    String(id).length > DATABASE_CONFIG.MAX_ID_LENGTH
  ) {
    throw new DatabaseError(
      "El identificador del registro no es válido.",
      "INVALID_RECORD_ID"
    );
  }

  return String(id);
}

function validateRecord(record) {
  if (
    !record ||
    typeof record !== "object" ||
    Array.isArray(record)
  ) {
    throw new DatabaseError(
      "El registro debe ser un objeto válido.",
      "INVALID_RECORD"
    );
  }

  return record;
}

function clone(value) {
  if (value === undefined) return undefined;

  try {
    return structuredClone(value);
  } catch {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch (error) {
      throw new DatabaseError(
        "No se han podido copiar los datos.",
        "CLONE_ERROR",
        error
      );
    }
  }
}

function timestamp() {
  return new Date().toISOString();
}

function generateId() {
  if (
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }

  return [
    "sp",
    Date.now().toString(36),
    Math.random().toString(36).slice(2, 12),
  ].join("-");
}

/* -------------------------------------------------------
   NORMALIZACIÓN DE TABLAS
------------------------------------------------------- */

function normalizeRecords(value) {
  if (value === null || value === undefined) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw new DatabaseError(
      "La tabla contiene datos incompatibles. Se esperaba una lista de registros.",
      "INVALID_TABLE_DATA"
    );
  }

  return value;
}

/* -------------------------------------------------------
   MOTOR DE BASE DE DATOS
------------------------------------------------------- */

/**
 * Crea una conexión de base de datos para una empresa.
 *
 * Ejemplo:
 *
 * const db = createDatabase({
 *   companyId: "empresa-123"
 * });
 *
 * const customers = await db.table("customers").getAll();
 *
 * La API es asíncrona para facilitar la futura migración
 * a Supabase, aunque el adaptador local sea síncrono.
 */

export function createDatabase({
  companyId,
  storage = null,
  onChange = null,
  readOnly = false,
} = {}) {
  const validCompanyId = validateCompanyId(companyId);
  const adapter = getStorage(storage);

  if (onChange !== null && typeof onChange !== "function") {
    throw new DatabaseError(
      "onChange debe ser una función.",
      "INVALID_CALLBACK"
    );
  }

  /* -----------------------------------------------------
     LECTURA INTERNA
  ----------------------------------------------------- */

  function getTableState(table) {
    const validTable = validateTable(table);

    const envelope = readDataEnvelope({
      companyId: validCompanyId,
      module: validTable,
      storage: adapter,
    });

    const records = normalizeRecords(
      envelope?.data ?? []
    );

    return {
      table: validTable,
      records: clone(records),
      updatedAt: envelope?.updatedAt ?? null,
      createdAt: envelope?.createdAt ?? null,
    };
  }

  function assertWritable() {
    if (readOnly) {
      throw new DatabaseError(
        "Esta conexión está en modo de solo lectura.",
        "READ_ONLY"
      );
    }
  }

  async function notifyChange(event) {
    if (!onChange) return;

    try {
      await onChange({
        companyId: validCompanyId,
        timestamp: timestamp(),
        ...event,
      });
    } catch (error) {
      // Un fallo de notificación no debe convertir
      // una escritura completada en una operación fallida.
      console.error(
        "[SPECULA DATABASE] Error en onChange:",
        error
      );
    }
  }

  /* -----------------------------------------------------
     ESCRITURA INTERNA
  ----------------------------------------------------- */

  async function saveTable(table, records, expectedUpdatedAt) {
    assertWritable();

    if (!Array.isArray(records)) {
      throw new DatabaseError(
        "Los datos de una tabla deben ser una lista.",
        "INVALID_TABLE_DATA"
      );
    }

    if (
      records.length > DATABASE_CONFIG.MAX_RECORDS_PER_TABLE
    ) {
      throw new DatabaseError(
        "La tabla supera el máximo de registros permitido.",
        "TABLE_LIMIT_EXCEEDED"
      );
    }

    const result = writeData({
      companyId: validCompanyId,
      module: table,
      data: clone(records),
      storage: adapter,
      expectedUpdatedAt,
      metadata: {
        source: "SPECULA_DATABASE",
        recordCount: records.length,
      },
    });

    return result;
  }

  /* -----------------------------------------------------
     OPERACIONES CRUD
  ----------------------------------------------------- */

  function table(tableName) {
    const validTable = validateTable(tableName);

    /**
     * Devuelve todos los registros.
     */

    async function getAll({
      includeDeleted = false,
      sortBy = null,
      order = "asc",
      limit = null,
      offset = 0,
    } = {}) {
      const state = getTableState(validTable);

      let records = state.records;

      if (!includeDeleted) {
        records = records.filter(
          (record) => record.deletedAt == null
        );
      }

      if (sortBy) {
        records = [...records].sort((a, b) => {
          const left = a?.[sortBy];
          const right = b?.[sortBy];

          let comparison = 0;

          if (left == null && right != null) comparison = -1;
          else if (left != null && right == null) comparison = 1;
          else if (left < right) comparison = -1;
          else if (left > right) comparison = 1;

          return order === "desc"
            ? -comparison
            : comparison;
        });
      }

      const safeOffset = Math.max(0, Number(offset) || 0);

      if (limit !== null) {
        const safeLimit = Math.max(0, Number(limit) || 0);

        records = records.slice(
          safeOffset,
          safeOffset + safeLimit
        );
      } else if (safeOffset > 0) {
        records = records.slice(safeOffset);
      }

      return clone(records);
    }

    /**
     * Obtiene un registro por su ID.
     */

    async function getById(id, {
      includeDeleted = false,
    } = {}) {
      const validId = validateRecordId(id);
      const state = getTableState(validTable);

      const record = state.records.find(
        (item) => String(item.id) === validId
      );

      if (!record) return null;

      if (!includeDeleted && record.deletedAt != null) {
        return null;
      }

      return clone(record);
    }

    /**
     * Inserta un nuevo registro.
     */

    async function insert(input, {
      id = null,
      metadata = {},
    } = {}) {
      assertWritable();

      const record = clone(validateRecord(input));
      const state = getTableState(validTable);

      const recordId = validateRecordId(
        id || record.id || generateId()
      );

      const duplicate = state.records.some(
        (item) => String(item.id) === recordId
      );

      if (duplicate) {
        throw new DatabaseError(
          `Ya existe un registro con el identificador ${recordId}.`,
          "DUPLICATE_RECORD"
        );
      }

      const now = timestamp();

      const newRecord = {
        ...record,
        id: recordId,
        companyId: validCompanyId,
        createdAt: record.createdAt || now,
        updatedAt: now,
        deletedAt: null,
      };

      const nextRecords = [
        ...state.records,
        newRecord,
      ];

      const result = await saveTable(
        validTable,
        nextRecords,
        state.updatedAt
      );

      await notifyChange({
        action: "INSERT",
        table: validTable,
        recordId,
        metadata,
      });

      return {
        record: clone(newRecord),
        storage: result,
      };
    }

    /**
     * Actualiza un registro existente.
     *
     * updater puede ser:
     * - Un objeto con los campos que cambian.
     * - Una función que devuelve el registro actualizado.
     */

    async function update(id, updater, {
      metadata = {},
    } = {}) {
      assertWritable();

      const validId = validateRecordId(id);
      const state = getTableState(validTable);

      const index = state.records.findIndex(
        (item) => String(item.id) === validId
      );

      if (index === -1) {
        throw new DatabaseError(
          "No se ha encontrado el registro que deseas actualizar.",
          "RECORD_NOT_FOUND"
        );
      }

      const previous = state.records[index];

      if (previous.deletedAt != null) {
        throw new DatabaseError(
          "No se puede actualizar un registro eliminado.",
          "RECORD_DELETED"
        );
      }

      let changes;

      if (typeof updater === "function") {
        changes = updater(clone(previous));
      } else {
        changes = updater;
      }

      validateRecord(changes);

      const now = timestamp();

      const updatedRecord = {
        ...previous,
        ...clone(changes),

        // Los campos de identidad y control no se pueden
        // modificar mediante una actualización ordinaria.
        id: previous.id,
        companyId: validCompanyId,
        createdAt: previous.createdAt,
        updatedAt: now,
        deletedAt: previous.deletedAt,
      };

      const nextRecords = [...state.records];
      nextRecords[index] = updatedRecord;

      const result = await saveTable(
        validTable,
        nextRecords,
        state.updatedAt
      );

      await notifyChange({
        action: "UPDATE",
        table: validTable,
        recordId: validId,
        metadata,
      });

      return {
        record: clone(updatedRecord),
        previous: clone(previous),
        storage: result,
      };
    }

    /**
     * Elimina un registro.
     *
     * Por defecto realiza eliminación lógica.
     * El registro puede recuperarse posteriormente.
     */

    async function remove(id, {
      hardDelete = false,
      confirmed = false,
      metadata = {},
    } = {}) {
      assertWritable();

      const validId = validateRecordId(id);
      const state = getTableState(validTable);

      const index = state.records.findIndex(
        (item) => String(item.id) === validId
      );

      if (index === -1) {
        throw new DatabaseError(
          "No se ha encontrado el registro.",
          "RECORD_NOT_FOUND"
        );
      }

      if (hardDelete && confirmed !== true) {
        throw new DatabaseError(
          "La eliminación definitiva requiere confirmación.",
          "CONFIRMATION_REQUIRED"
        );
      }

      const previous = state.records[index];

      let nextRecords;

      if (hardDelete) {
        nextRecords = state.records.filter(
          (item) => String(item.id) !== validId
        );
      } else {
        const now = timestamp();

        nextRecords = [...state.records];

        nextRecords[index] = {
          ...previous,
          deletedAt: now,
          updatedAt: now,
        };
      }

      const result = await saveTable(
        validTable,
        nextRecords,
        state.updatedAt
      );

      await notifyChange({
        action: hardDelete ? "HARD_DELETE" : "DELETE",
        table: validTable,
        recordId: validId,
        metadata,
      });

      return {
        success: true,
        hardDelete,
        recordId: validId,
        storage: result,
      };
    }

    /**
     * Recupera un registro eliminado lógicamente.
     */

    async function restore(id, {
      metadata = {},
    } = {}) {
      assertWritable();

      const validId = validateRecordId(id);
      const state = getTableState(validTable);

      const index = state.records.findIndex(
        (item) => String(item.id) === validId
      );

      if (index === -1) {
        throw new DatabaseError(
          "No se ha encontrado el registro.",
          "RECORD_NOT_FOUND"
        );
      }

      const previous = state.records[index];

      if (previous.deletedAt == null) {
        return {
          success: true,
          alreadyActive: true,
          record: clone(previous),
        };
      }

      const restored = {
        ...previous,
        deletedAt: null,
        updatedAt: timestamp(),
      };

      const nextRecords = [...state.records];
      nextRecords[index] = restored;

      const result = await saveTable(
        validTable,
        nextRecords,
        state.updatedAt
      );

      await notifyChange({
        action: "RESTORE",
        table: validTable,
        recordId: validId,
        metadata,
      });

      return {
        success: true,
        record: clone(restored),
        storage: result,
      };
    }

    /**
     * Busca registros mediante una función.
     */

    async function find(predicate, {
      includeDeleted = false,
    } = {}) {
      if (typeof predicate !== "function") {
        throw new DatabaseError(
          "La búsqueda necesita una función de filtrado.",
          "INVALID_PREDICATE"
        );
      }

      const records = await getAll({
        includeDeleted,
      });

      return records.filter(predicate);
    }

    /**
     * Devuelve el primer registro que coincide.
     */

    async function findOne(predicate, options = {}) {
      const results = await find(predicate, options);
      return results.length ? results[0] : null;
    }

    /**
     * Cuenta registros.
     */

    async function count({
      includeDeleted = false,
      predicate = null,
    } = {}) {
      let records = await getAll({
        includeDeleted,
      });

      if (predicate !== null) {
        if (typeof predicate !== "function") {
          throw new DatabaseError(
            "El filtro de conteo no es válido.",
            "INVALID_PREDICATE"
          );
        }

        records = records.filter(predicate);
      }

      return records.length;
    }

    /**
     * Inserta varios registros.
     */

    async function insertMany(inputs, {
      metadata = {},
    } = {}) {
      assertWritable();

      if (!Array.isArray(inputs)) {
        throw new DatabaseError(
          "La operación necesita una lista de registros.",
          "INVALID_RECORDS"
        );
      }

      if (inputs.length === 0) return [];

      const state = getTableState(validTable);
      const now = timestamp();

      const existingIds = new Set(
        state.records.map((item) => String(item.id))
      );

      const newRecords = inputs.map((input) => {
        const record = clone(validateRecord(input));

        const id = validateRecordId(
          record.id || generateId()
        );

        if (existingIds.has(id)) {
          throw new DatabaseError(
            `Identificador duplicado: ${id}`,
            "DUPLICATE_RECORD"
          );
        }

        existingIds.add(id);

        return {
          ...record,
          id,
          companyId: validCompanyId,
          createdAt: record.createdAt || now,
          updatedAt: now,
          deletedAt: null,
        };
      });

      const nextRecords = [
        ...state.records,
        ...newRecords,
      ];

      const result = await saveTable(
        validTable,
        nextRecords,
        state.updatedAt
      );

      await notifyChange({
        action: "INSERT_MANY",
        table: validTable,
        recordIds: newRecords.map((item) => item.id),
        metadata,
      });

      return {
        records: clone(newRecords),
        storage: result,
      };
    }

    /**
     * Actualiza varios registros.
     */

    async function updateMany(predicate, updater, {
      metadata = {},
    } = {}) {
      assertWritable();

      if (
        typeof predicate !== "function" ||
        typeof updater !== "function"
      ) {
        throw new DatabaseError(
          "La actualización masiva necesita funciones válidas.",
          "INVALID_BULK_OPERATION"
        );
      }

      const state = getTableState(validTable);
      const now = timestamp();

      let updatedCount = 0;

      const nextRecords = state.records.map((record) => {
        if (record.deletedAt != null || !predicate(record)) {
          return record;
        }

        const changes = updater(clone(record));
        validateRecord(changes);

        updatedCount += 1;

        return {
          ...record,
          ...clone(changes),
          id: record.id,
          companyId: validCompanyId,
          createdAt: record.createdAt,
          updatedAt: now,
          deletedAt: record.deletedAt,
        };
      });

      if (updatedCount === 0) {
        return {
          success: true,
          updatedCount: 0,
        };
      }

      const result = await saveTable(
        validTable,
        nextRecords,
        state.updatedAt
      );

      await notifyChange({
        action: "UPDATE_MANY",
        table: validTable,
        updatedCount,
        metadata,
      });

      return {
        success: true,
        updatedCount,
        storage: result,
      };
    }

    /**
     * Elimina todos los registros de una tabla.
     */

    async function clear({
      confirmed = false,
      hardDelete = false,
      metadata = {},
    } = {}) {
      assertWritable();

      if (confirmed !== true) {
        throw new DatabaseError(
          "Vaciar una tabla requiere confirmación explícita.",
          "CONFIRMATION_REQUIRED"
        );
      }

      const state = getTableState(validTable);
      const now = timestamp();

      const nextRecords = hardDelete
        ? []
        : state.records.map((record) => ({
            ...record,
            deletedAt: record.deletedAt || now,
            updatedAt: now,
          }));

      const result = await saveTable(
        validTable,
        nextRecords,
        state.updatedAt
      );

      await notifyChange({
        action: "CLEAR_TABLE",
        table: validTable,
        hardDelete,
        affectedRecords: state.records.length,
        metadata,
      });

      return {
        success: true,
        affectedRecords: state.records.length,
        storage: result,
      };
    }

    return {
      name: validTable,
      getAll,
      getById,
      insert,
      insertMany,
      update,
      updateMany,
      remove,
      restore,
      find,
      findOne,
      count,
      clear,
    };
  }

  /* -----------------------------------------------------
     INTERFAZ DE LA CONEXIÓN
  ----------------------------------------------------- */

  return {
    companyId: validCompanyId,
    readOnly,

    table,

    /**
     * Comprueba la conexión local.
     */

    async ping() {
      try {
        adapter.length;

        return {
          connected: true,
          provider: "localStorage",
          companyId: validCompanyId,
          checkedAt: timestamp(),
        };
      } catch (error) {
        return {
          connected: false,
          provider: "localStorage",
          companyId: validCompanyId,
          error: error.message,
        };
      }
    },

    /**
     * Devuelve información de las tablas disponibles.
     */

    async getTables() {
      return DATABASE_CONFIG.DEFAULT_TABLES.map(
        (name) => ({
          name,
          available: true,
        })
      );
    },

    /**
     * Devuelve un resumen de una tabla.
     */

    async describe(tableName) {
      const validTable = validateTable(tableName);
      const state = getTableState(validTable);

      return {
        name: validTable,
        companyId: validCompanyId,
        records: state.records.length,
        createdAt: state.createdAt,
        updatedAt: state.updatedAt,
      };
    },
  };
}

/* -------------------------------------------------------
   CONEXIÓN RÁPIDA POR EMPRESA
------------------------------------------------------- */

export function databaseForCompany(companyId, options = {}) {
  return createDatabase({
    ...options,
    companyId,
  });
}

/* -------------------------------------------------------
   UTILIDADES GENERALES
------------------------------------------------------- */

/**
 * Crea un identificador nuevo.
 */

export function createRecordId() {
  return generateId();
}

/**
 * Comprueba que una conexión de base de datos
 * tiene el formato esperado.
 */

export function isDatabaseConnection(value) {
  return Boolean(
    value &&
    typeof value === "object" &&
    typeof value.table === "function" &&
    typeof value.ping === "function" &&
    typeof value.companyId === "string"
  );
}

/**
 * Comprueba si un registro pertenece a una empresa.
 */

export function belongsToCompany(record, companyId) {
  if (!record || typeof record !== "object") {
    return false;
  }

  return record.companyId === companyId;
}

/**
 * Devuelve una lista de tablas base.
 */

export function getDefaultTables() {
  return [...DATABASE_CONFIG.DEFAULT_TABLES];
}

/**
 * Devuelve el estado de conexión de la base de datos.
 */

export async function testDatabaseConnection(companyId, options = {}) {
  const database = createDatabase({
    ...options,
    companyId,
  });

  return database.ping();
}
