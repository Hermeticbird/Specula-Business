/**
 * SPECULA BUSINESS 3.0
 * Offline Manager
 *
 * Coordinador central del sistema offline-first.
 *
 * Responsabilidades:
 * - Gestionar operaciones locales.
 * - Registrar operaciones en la cola de sincronización.
 * - Mantener los datos separados por empresa.
 * - Coordinar IndexedDB y Supabase.
 * - Recuperar información local.
 * - Sincronizar operaciones pendientes.
 * - Actualizar estados de sincronización.
 *
 * Este módulo no sustituye a la capa de permisos ni a RLS.
 */

import {
  saveOfflineRecord,
  getOfflineRecord,
  getOfflineRecords,
  updateOfflineRecordSyncStatus,
  deleteOfflineRecord,
  saveOfflineFile,
  getOfflineFile,
  getOfflineFiles,
  deleteOfflineFile,
  getOfflineStorageStats,
  getOfflineStorageStatus,
} from "./offline-storage.js";

import {
  enqueueSyncOperation,
  getPendingSyncOperations,
  getSyncQueueStats,
} from "./sync-queue.js";

import {
  syncPendingOperations,
  getSyncEngineStatus,
  canSynchronize,
} from "./sync-engine.js";

// --------------------------------------------------
// CONFIGURACIÓN
// --------------------------------------------------

const DEFAULT_RECORD_COLUMN = "id";

const VALID_SYNC_TYPES = [
  "INSERT",
  "UPDATE",
  "DELETE",
  "UPSERT",
];

// --------------------------------------------------
// ESTADO DEL MANAGER
// --------------------------------------------------

const managerState = {
  initialized: false,
  activeCompanyId: null,
  lastOperationAt: null,
  lastSyncAt: null,
  lastError: null,
};

// --------------------------------------------------
// UTILIDADES
// --------------------------------------------------

function createTimestamp() {
  return new Date().toISOString();
}

function createOperationId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `specula-op-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function validateCompanyId(companyId) {
  if (
    typeof companyId !== "string" ||
    !companyId.trim()
  ) {
    throw new Error(
      "SPECULA: no se ha indicado una empresa válida."
    );
  }

  return companyId.trim();
}

function validateTable(table) {
  if (
    typeof table !== "string" ||
    !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(table)
  ) {
    throw new Error(
      "SPECULA: nombre de tabla no válido."
    );
  }

  return table;
}

function validateRecordId(id) {
  if (
    id === null ||
    id === undefined ||
    id === ""
  ) {
    throw new Error(
      "SPECULA: el registro necesita un identificador."
    );
  }

  return id;
}

function validateRecord(record) {
  if (
    !record ||
    typeof record !== "object" ||
    Array.isArray(record)
  ) {
    throw new Error(
      "SPECULA: los datos del registro no son válidos."
    );
  }

  return record;
}

function validateSyncType(type) {
  const normalized = String(type || "").toUpperCase();

  if (!VALID_SYNC_TYPES.includes(normalized)) {
    throw new Error(
      `SPECULA: operación no permitida: ${normalized}.`
    );
  }

  return normalized;
}

function updateLastOperation() {
  managerState.lastOperationAt = createTimestamp();
}

// --------------------------------------------------
// INICIALIZACIÓN
// --------------------------------------------------

export async function initializeOfflineManager({
  companyId,
} = {}) {
  companyId = validateCompanyId(companyId);

  managerState.activeCompanyId = companyId;
  managerState.initialized = true;
  managerState.lastError = null;

  const [storageStatus, queueStats] = await Promise.all([
    getOfflineStorageStatus(),
    getSyncQueueStats(),
  ]);

  return {
    initialized: true,
    companyId,
    storage: storageStatus,
    queue: queueStats,
    initializedAt: createTimestamp(),
  };
}

// --------------------------------------------------
// COMPROBACIÓN DE EMPRESA ACTIVA
// --------------------------------------------------

function resolveCompanyId(companyId) {
  const resolved =
    companyId ||
    managerState.activeCompanyId;

  return validateCompanyId(resolved);
}

// --------------------------------------------------
// REGISTRAR OPERACIÓN EN COLA
// --------------------------------------------------

async function registerSyncOperation({
  companyId,
  table,
  type,
  recordId = null,
  payload = null,
  additionalFilters = null,
  onConflict = null,
} = {}) {
  companyId = validateCompanyId(companyId);
  table = validateTable(table);
  type = validateSyncType(type);

  const operation = {
    operationId: createOperationId(),
    companyId,
    table,
    type,
    recordId,
    payload,
    createdAt: createTimestamp(),
  };

  if (additionalFilters) {
    operation.additionalFilters = additionalFilters;
  }

  if (onConflict) {
    operation.onConflict = onConflict;
  }

  const queuedOperation = await enqueueSyncOperation(
    operation
  );

  updateLastOperation();

  return {
    operationId:
      queuedOperation?.operationId ||
      queuedOperation?.id ||
      operation.operationId,
    companyId,
    table,
    type,
    queued: true,
  };
}

// --------------------------------------------------
// CREAR REGISTRO
// --------------------------------------------------

export async function createOfflineRecord({
  companyId,
  table,
  record,
  module = null,
} = {}) {
  companyId = resolveCompanyId(companyId);
  table = validateTable(table);
  record = validateRecord(record);

  const id = validateRecordId(
    record.id || createOperationId()
  );

  const normalizedRecord = {
    ...record,
    id,
  };

  // Primero guardamos la información local.
  const localRecord = await saveOfflineRecord({
    companyId,
    table,
    record: normalizedRecord,
    id,
    module,
    syncStatus: "pending",
  });

  try {
    const queueResult = await registerSyncOperation({
      companyId,
      table,
      type: "INSERT",
      recordId: id,
      payload: normalizedRecord,
    });

    return {
      success: true,
      localSaved: true,
      queued: true,
      companyId,
      table,
      id,
      record: localRecord,
      operation: queueResult,
    };

  } catch (error) {
    managerState.lastError = error.message;

    return {
      success: false,
      localSaved: true,
      queued: false,
      localOnly: true,
      companyId,
      table,
      id,
      record: localRecord,
      warning:
        "El registro está guardado localmente, pero no se pudo añadir a la cola.",
      error: error.message,
    };
  }
}

// --------------------------------------------------
// ACTUALIZAR REGISTRO
// --------------------------------------------------

export async function updateOfflineRecord({
  companyId,
  table,
  id,
  changes,
  module = null,
} = {}) {
  companyId = resolveCompanyId(companyId);
  table = validateTable(table);
  id = validateRecordId(id);
  changes = validateRecord(changes);

  const existing = await getOfflineRecord({
    companyId,
    table,
    id,
  });

  if (!existing) {
    throw new Error(
      "No se encuentra el registro en el almacenamiento local de esta empresa."
    );
  }

  const normalizedChanges = {
    ...changes,
  };

  // El identificador y la empresa no se cambian
  // desde una actualización ordinaria.
  delete normalizedChanges.id;
  delete normalizedChanges.empresa_id;
  delete normalizedChanges.company_id;

  const updatedRecord = {
    ...existing.record,
    ...normalizedChanges,
    id,
  };

  const localRecord = await saveOfflineRecord({
    companyId,
    table,
    record: updatedRecord,
    id,
    module: module || existing.module,
    syncStatus: "pending",
  });

  try {
    const queueResult = await registerSyncOperation({
      companyId,
      table,
      type: "UPDATE",
      recordId: id,
      payload: normalizedChanges,
    });

    return {
      success: true,
      localSaved: true,
      queued: true,
      companyId,
      table,
      id,
      record: localRecord,
      operation: queueResult,
    };

  } catch (error) {
    managerState.lastError = error.message;

    return {
      success: false,
      localSaved: true,
      queued: false,
      localOnly: true,
      companyId,
      table,
      id,
      record: localRecord,
      warning:
        "Los cambios están guardados localmente, pero no se pudieron añadir a la cola.",
      error: error.message,
    };
  }
}

// --------------------------------------------------
// ELIMINAR REGISTRO
// --------------------------------------------------

export async function deleteOfflineRecordAndQueue({
  companyId,
  table,
  id,
} = {}) {
  companyId = resolveCompanyId(companyId);
  table = validateTable(table);
  id = validateRecordId(id);

  const existing = await getOfflineRecord({
    companyId,
    table,
    id,
  });

  if (!existing) {
    throw new Error(
      "No se encuentra el registro local que se quiere eliminar."
    );
  }

  // Registramos primero la eliminación pendiente.
  const queueResult = await registerSyncOperation({
    companyId,
    table,
    type: "DELETE",
    recordId: id,
    payload: null,
  });

  // Después eliminamos la copia local.
  await deleteOfflineRecord({
    companyId,
    table,
    id,
  });

  return {
    success: true,
    localDeleted: true,
    queued: true,
    companyId,
    table,
    id,
    operation: queueResult,
  };
}

// --------------------------------------------------
// UPSERT LOCAL
// --------------------------------------------------

export async function upsertOfflineRecord({
  companyId,
  table,
  record,
  module = null,
  onConflict = null,
} = {}) {
  companyId = resolveCompanyId(companyId);
  table = validateTable(table);
  record = validateRecord(record);

  const id = validateRecordId(
    record.id || createOperationId()
  );

  const normalizedRecord = {
    ...record,
    id,
  };

  const existing = await getOfflineRecord({
    companyId,
    table,
    id,
  });

  const localRecord = await saveOfflineRecord({
    companyId,
    table,
    record: normalizedRecord,
    id,
    module,
    syncStatus: "pending",
  });

  try {
    const queueResult = await registerSyncOperation({
      companyId,
      table,
      type: existing ? "UPDATE" : "INSERT",
      recordId: id,
      payload: existing
        ? Object.fromEntries(
            Object.entries(normalizedRecord).filter(
              ([key, value]) =>
                key !== "id" &&
                existing.record?.[key] !== value
            )
          )
        : normalizedRecord,
      onConflict,
    });

    return {
      success: true,
      localSaved: true,
      queued: true,
      created: !existing,
      companyId,
      table,
      id,
      record: localRecord,
      operation: queueResult,
    };

  } catch (error) {
    managerState.lastError = error.message;

    return {
      success: false,
      localSaved: true,
      queued: false,
      localOnly: true,
      companyId,
      table,
      id,
      record: localRecord,
      error: error.message,
    };
  }
}

// --------------------------------------------------
// CONSULTAR REGISTROS
// --------------------------------------------------

export async function findOfflineRecord({
  companyId,
  table,
  id,
} = {}) {
  companyId = resolveCompanyId(companyId);

  return getOfflineRecord({
    companyId,
    table: validateTable(table),
    id: validateRecordId(id),
  });
}

export async function listOfflineRecords({
  companyId,
  table = null,
  module = null,
  syncStatus = null,
} = {}) {
  companyId = resolveCompanyId(companyId);

  if (table) {
    table = validateTable(table);
  }

  return getOfflineRecords({
    companyId,
    table,
    module,
    syncStatus,
  });
}

// --------------------------------------------------
// GESTIÓN DE ARCHIVOS
// --------------------------------------------------

export async function storeOfflineFile({
  companyId,
  file,
  recordId = null,
  category = "general",
  name = null,
  metadata = {},
} = {}) {
  companyId = resolveCompanyId(companyId);

  const result = await saveOfflineFile({
    companyId,
    file,
    recordId,
    category,
    name,
    metadata,
  });

  updateLastOperation();

  return {
    success: true,
    storedLocally: true,
    uploaded: false,
    ...result,
  };
}

export async function findOfflineFile({
  companyId,
  id,
} = {}) {
  companyId = resolveCompanyId(companyId);

  return getOfflineFile({
    companyId,
    id,
  });
}

export async function listOfflineFiles({
  companyId,
  recordId = null,
  category = null,
} = {}) {
  companyId = resolveCompanyId(companyId);

  return getOfflineFiles({
    companyId,
    recordId,
    category,
  });
}

export async function removeOfflineFile({
  companyId,
  id,
} = {}) {
  companyId = resolveCompanyId(companyId);

  return deleteOfflineFile({
    companyId,
    id,
  });
}

// --------------------------------------------------
// SINCRONIZAR EMPRESA ACTIVA
// --------------------------------------------------

export async function synchronizeOfflineData({
  companyId,
  tenantColumn,
  allowedTables,
  recordColumn = DEFAULT_RECORD_COLUMN,
  batchSize = 100,
  onProgress = null,
} = {}) {
  companyId = resolveCompanyId(companyId);

  if (!tenantColumn) {
    throw new Error(
      "Se necesita indicar la columna de empresa de Supabase."
    );
  }

  if (
    !Array.isArray(allowedTables) ||
    allowedTables.length === 0
  ) {
    throw new Error(
      "No se han indicado las tablas autorizadas."
    );
  }

  if (!canSynchronize()) {
    return {
      success: false,
      skipped: true,
      reason:
        "La sincronización no está disponible en este momento.",
      companyId,
    };
  }

  // Capturamos la cola antes de sincronizar para poder
  // actualizar los estados de los registros locales.
  const pendingBeforeSync =
    await getPendingSyncOperations();

  const companyPending = pendingBeforeSync.filter(
    (operation) =>
      operation?.companyId === companyId
  );

  const result = await syncPendingOperations({
    companyId,
    tenantColumn,
    allowedTables,
    recordColumn,
    batchSize,
    onProgress,
  });

  const successfulIds = new Set(
    (result.operations || [])
      .filter((operation) => operation.status === "success")
      .map((operation) => operation.operationId)
  );

  const failedIds = new Set(
    (result.operations || [])
      .filter((operation) => operation.status === "failed")
      .map((operation) => operation.operationId)
  );

  const statusUpdates = [];

  for (const operation of companyPending) {
    const operationId =
      operation.operationId ??
      operation.id;

    if (
      !successfulIds.has(operationId) &&
      !failedIds.has(operationId)
    ) {
      continue;
    }

    const recordId =
      operation.recordId ??
      operation.record_id ??
      operation.payload?.id;

    if (
      recordId === null ||
      recordId === undefined
    ) {
      continue;
    }

    // Una eliminación no necesita actualizar un registro
    // que ya no existe en el almacenamiento local.
    if (
      String(operation.type).toUpperCase() === "DELETE"
    ) {
      continue;
    }

    statusUpdates.push(
      updateOfflineRecordSyncStatus({
        companyId,
        table: operation.table,
        id: recordId,
        syncStatus: successfulIds.has(operationId)
          ? "synced"
          : "failed",
      })
    );
  }

  await Promise.allSettled(statusUpdates);

  managerState.lastSyncAt = createTimestamp();
  managerState.lastError = result.error || null;

  return {
    ...result,
    companyId,
    localStatusesUpdated: statusUpdates.length,
    synchronizedAt: managerState.lastSyncAt,
  };
}

// --------------------------------------------------
// ESTADO GENERAL
// --------------------------------------------------

export async function getOfflineManagerStatus({
  companyId,
} = {}) {
  companyId = resolveCompanyId(companyId);

  const [
    storageStats,
    storageStatus,
    queueStats,
  ] = await Promise.all([
    getOfflineStorageStats({ companyId }),
    getOfflineStorageStatus(),
    getSyncQueueStats(),
  ]);

  return {
    initialized: managerState.initialized,
    companyId,
    lastOperationAt: managerState.lastOperationAt,
    lastSyncAt: managerState.lastSyncAt,
    lastError: managerState.lastError,

    online:
      typeof navigator === "undefined"
        ? true
        : navigator.onLine !== false,

    storage: storageStatus,
    storageStats,
    queue: queueStats,
    syncEngine: getSyncEngineStatus(),
  };
}

// --------------------------------------------------
// CAMBIAR EMPRESA ACTIVA
// --------------------------------------------------

export function setOfflineActiveCompany(companyId) {
  companyId = validateCompanyId(companyId);

  managerState.activeCompanyId = companyId;
  managerState.initialized = true;

  return {
    success: true,
    companyId,
    changedAt: createTimestamp(),
  };
}

// --------------------------------------------------
// OBTENER EMPRESA ACTIVA
// --------------------------------------------------

export function getOfflineActiveCompany() {
  return managerState.activeCompanyId;
}

// --------------------------------------------------
// REINICIAR CONTEXTO
// --------------------------------------------------

export function resetOfflineManagerContext() {
  managerState.initialized = false;
  managerState.activeCompanyId = null;
  managerState.lastOperationAt = null;
  managerState.lastError = null;

  return true;
}