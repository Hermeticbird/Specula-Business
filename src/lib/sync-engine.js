/**
 * SPECULA BUSINESS 3.0
 * Sync Engine
 *
 * Motor central de sincronización entre almacenamiento local
 * y Supabase.
 *
 * Responsabilidades:
 * - Envío de operaciones pendientes.
 * - Sincronización por empresa.
 * - Control de operaciones simultáneas.
 * - Gestión de errores y reintentos.
 * - Protección contra escrituras sin aislamiento empresarial.
 * - Control de conexión.
 * - Resultados detallados de sincronización.
 *
 * IMPORTANTE:
 * Este módulo no crea tablas ni modifica la estructura de Supabase.
 * Las políticas RLS deben estar configuradas también en el servidor.
 */

import { supabase, supabaseReady } from "./supabase.js";

import {
  getPendingSyncOperations,
  markSyncing,
  markSyncSuccess,
  markSyncError,
} from "./sync-queue.js";

// --------------------------------------------------
// CONFIGURACIÓN INTERNA
// --------------------------------------------------

const DEFAULT_BATCH_SIZE = 100;

let activeSyncPromise = null;

const engineState = {
  running: false,
  lastStartedAt: null,
  lastFinishedAt: null,
  lastCompanyId: null,
  lastResult: null,
  lastError: null,
  totalProcessed: 0,
  totalSucceeded: 0,
  totalFailed: 0,
};

// --------------------------------------------------
// UTILIDADES
// --------------------------------------------------

function isBrowserOnline() {
  if (typeof navigator === "undefined") {
    return true;
  }

  return navigator.onLine !== false;
}

function normalizeOperationType(operation) {
  return String(
    operation?.type ??
    operation?.operation ??
    operation?.action ??
    ""
  ).toUpperCase();
}

function getOperationId(operation) {
  return (
    operation?.operationId ??
    operation?.id ??
    null
  );
}

function isValidIdentifier(value) {
  return (
    typeof value === "string" &&
    /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(value)
  );
}

function normalizeAllowedTables(tables) {
  if (!Array.isArray(tables)) {
    return [];
  }

  return tables.filter(isValidIdentifier);
}

function getOperationPayload(operation) {
  return operation?.payload ?? operation?.data ?? null;
}

function getOperationRecordId(operation, payload, recordColumn) {
  return (
    operation?.recordId ??
    operation?.record_id ??
    (payload && !Array.isArray(payload)
      ? payload[recordColumn]
      : null)
  );
}

function createResult() {
  return {
    success: true,
    companyId: null,
    processed: 0,
    succeeded: 0,
    failed: 0,
    skipped: 0,
    operations: [],
    startedAt: new Date().toISOString(),
    finishedAt: null,
  };
}

function addOperationResult(result, operation, status, message = null) {
  result.operations.push({
    operationId: getOperationId(operation),
    table: operation?.table ?? null,
    type: normalizeOperationType(operation),
    status,
    message,
  });
}

// --------------------------------------------------
// VALIDACIÓN DE CONFIGURACIÓN
// --------------------------------------------------

function validateConfiguration(options = {}) {
  const {
    companyId,
    tenantColumn,
    allowedTables,
    recordColumn = "id",
  } = options;

  if (!companyId || typeof companyId !== "string") {
    throw new Error(
      "La sincronización requiere un companyId válido."
    );
  }

  if (!isValidIdentifier(tenantColumn)) {
    throw new Error(
      "Debes indicar una tenantColumn válida para aislar los datos de la empresa."
    );
  }

  if (!isValidIdentifier(recordColumn)) {
    throw new Error(
      "La columna identificadora de los registros no es válida."
    );
  }

  const tables = normalizeAllowedTables(allowedTables);

  if (tables.length === 0) {
    throw new Error(
      "Debes proporcionar una lista de tablas autorizadas para sincronizar."
    );
  }

  return {
    companyId,
    tenantColumn,
    recordColumn,
    allowedTables: tables,
    batchSize: Math.max(
      1,
      Math.min(
        Number(options.batchSize) || DEFAULT_BATCH_SIZE,
        DEFAULT_BATCH_SIZE
      )
    ),
    onProgress:
      typeof options.onProgress === "function"
        ? options.onProgress
        : null,
  };
}

// --------------------------------------------------
// VALIDACIÓN DE OPERACIONES
// --------------------------------------------------

function validateOperation(operation, config) {
  const operationId = getOperationId(operation);
  const table = operation?.table;
  const type = normalizeOperationType(operation);
  const payload = getOperationPayload(operation);

  if (!operationId) {
    throw new Error("La operación no tiene identificador.");
  }

  if (!isValidIdentifier(table)) {
    throw new Error("Nombre de tabla no válido.");
  }

  if (!config.allowedTables.includes(table)) {
    throw new Error(
      `La tabla "${table}" no está autorizada para sincronización.`
    );
  }

  if (operation.companyId !== config.companyId) {
    throw new Error(
      "La operación pertenece a otra empresa."
    );
  }

  if (
    !["INSERT", "UPDATE", "DELETE", "UPSERT"].includes(type)
  ) {
    throw new Error(
      `Tipo de operación no permitido: ${type || "desconocido"}.`
    );
  }

  if (
    type !== "DELETE" &&
    (
      !payload ||
      typeof payload !== "object"
    )
  ) {
    throw new Error(
      "La operación no contiene datos válidos."
    );
  }

  if (
    type !== "DELETE" &&
    Array.isArray(payload) &&
    payload.length === 0
  ) {
    throw new Error(
      "No se puede sincronizar una lista vacía."
    );
  }

  return {
    operationId,
    table,
    type,
    payload,
  };
}

// --------------------------------------------------
// PROTECCIÓN MULTIEMPRESA
// --------------------------------------------------

function attachTenantToPayload(payload, tenantColumn, companyId) {
  if (Array.isArray(payload)) {
    return payload.map((item) =>
      attachTenantToPayload(item, tenantColumn, companyId)
    );
  }

  if (!payload || typeof payload !== "object") {
    throw new Error("Los datos enviados no son válidos.");
  }

  const existingTenant = payload[tenantColumn];

  if (
    existingTenant !== undefined &&
    existingTenant !== companyId
  ) {
    throw new Error(
      "El registro contiene un identificador de empresa diferente."
    );
  }

  return {
    ...payload,
    [tenantColumn]: companyId,
  };
}

// --------------------------------------------------
// EJECUCIÓN DE OPERACIONES SUPABASE
// --------------------------------------------------

async function executeInsert(operation, config) {
  const payload = attachTenantToPayload(
    getOperationPayload(operation),
    config.tenantColumn,
    config.companyId
  );

  const { error } = await supabase
    .from(operation.table)
    .insert(payload);

  if (error) {
    throw error;
  }
}

async function executeUpsert(operation, config) {
  const payload = attachTenantToPayload(
    getOperationPayload(operation),
    config.tenantColumn,
    config.companyId
  );

  const options = operation.onConflict
    ? { onConflict: operation.onConflict }
    : undefined;

  const query = options
    ? supabase.from(operation.table).upsert(payload, options)
    : supabase.from(operation.table).upsert(payload);

  const { error } = await query;

  if (error) {
    throw error;
  }
}

async function executeUpdate(operation, config) {
  const originalPayload = getOperationPayload(operation);

  const payload = attachTenantToPayload(
    originalPayload,
    config.tenantColumn,
    config.companyId
  );

  const recordId = getOperationRecordId(
    operation,
    originalPayload,
    config.recordColumn
  );

  if (recordId === null || recordId === undefined) {
    throw new Error(
      "No se puede actualizar un registro sin identificador."
    );
  }

  // Evitamos modificar el identificador de empresa
  // mediante una operación UPDATE.
  delete payload[config.tenantColumn];

  let query = supabase
    .from(operation.table)
    .update(payload)
    .eq(config.recordColumn, recordId)
    .eq(config.tenantColumn, config.companyId);

  if (typeof operation.additionalFilters === "object") {
    for (const [column, value] of Object.entries(
      operation.additionalFilters
    )) {
      if (!isValidIdentifier(column)) {
        throw new Error("Filtro adicional no válido.");
      }

      if (column === config.tenantColumn) {
        continue;
      }

      query = query.eq(column, value);
    }
  }

  const { error } = await query;

  if (error) {
    throw error;
  }
}

async function executeDelete(operation, config) {
  const payload = getOperationPayload(operation);

  const recordId = getOperationRecordId(
    operation,
    payload,
    config.recordColumn
  );

  if (recordId === null || recordId === undefined) {
    throw new Error(
      "No se puede eliminar un registro sin identificador."
    );
  }

  let query = supabase
    .from(operation.table)
    .delete()
    .eq(config.recordColumn, recordId)
    .eq(config.tenantColumn, config.companyId);

  if (typeof operation.additionalFilters === "object") {
    for (const [column, value] of Object.entries(
      operation.additionalFilters
    )) {
      if (!isValidIdentifier(column)) {
        throw new Error("Filtro adicional no válido.");
      }

      if (column === config.tenantColumn) {
        continue;
      }

      query = query.eq(column, value);
    }
  }

  const { error } = await query;

  if (error) {
    throw error;
  }
}

// --------------------------------------------------
// EJECUTOR CENTRAL
// --------------------------------------------------

async function executeOperation(operation, config) {
  const validated = validateOperation(operation, config);

  switch (validated.type) {
    case "INSERT":
      await executeInsert(operation, config);
      break;

    case "UPDATE":
      await executeUpdate(operation, config);
      break;

    case "DELETE":
      await executeDelete(operation, config);
      break;

    case "UPSERT":
      await executeUpsert(operation, config);
      break;

    default:
      throw new Error("Operación no reconocida.");
  }
}

// --------------------------------------------------
// SINCRONIZACIÓN DE UNA OPERACIÓN
// --------------------------------------------------

async function synchronizeSingleOperation(operation, config, result) {
  const operationId = getOperationId(operation);

  try {
    if (!isBrowserOnline()) {
      throw new Error("No hay conexión a Internet.");
    }

    // Revalidación inmediatamente antes del envío.
    validateOperation(operation, config);

    await markSyncing(operationId);

    await executeOperation(operation, config);

    await markSyncSuccess(operationId);

    result.succeeded += 1;

    addOperationResult(
      result,
      operation,
      "success"
    );

  } catch (error) {
    const message =
      error?.message ||
      "Error desconocido durante la sincronización.";

    try {
      await markSyncError(operationId, message);
    } catch (queueError) {
      console.error(
        "[SPECULA SYNC] No se pudo actualizar la cola:",
        queueError
      );
    }

    result.failed += 1;

    addOperationResult(
      result,
      operation,
      "failed",
      message
    );

    console.error(
      `[SPECULA SYNC] Error en ${operation?.table || "tabla desconocida"}:`,
      error
    );
  }

  result.processed += 1;

  engineState.totalProcessed += 1;

  if (
    typeof config.onProgress === "function"
  ) {
    try {
      config.onProgress({
        processed: result.processed,
        succeeded: result.succeeded,
        failed: result.failed,
        total: result.processed + result.skipped,
        companyId: config.companyId,
      });
    } catch (callbackError) {
      console.error(
        "[SPECULA SYNC] Error en callback de progreso:",
        callbackError
      );
    }
  }
}

// --------------------------------------------------
// SINCRONIZACIÓN PRINCIPAL
// --------------------------------------------------

export async function syncPendingOperations(options = {}) {
  // Evita dos procesos de sincronización simultáneos.
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = runSynchronization(options);

  try {
    return await activeSyncPromise;
  } finally {
    activeSyncPromise = null;
  }
}

async function runSynchronization(options) {
  const config = validateConfiguration(options);

  const result = createResult();

  result.companyId = config.companyId;

  engineState.running = true;
  engineState.lastStartedAt = result.startedAt;
  engineState.lastCompanyId = config.companyId;
  engineState.lastError = null;

  try {
    if (!supabaseReady || !supabase) {
      throw new Error(
        "Supabase no está configurado o disponible."
      );
    }

    if (!isBrowserOnline()) {
      throw new Error(
        "No hay conexión a Internet. La cola local se conserva."
      );
    }

    const pendingOperations = await getPendingSyncOperations();

    if (!Array.isArray(pendingOperations)) {
      throw new Error(
        "No se ha podido recuperar la cola de sincronización."
      );
    }

    // Nunca se mezclan operaciones de empresas distintas.
    const companyOperations = pendingOperations.filter(
      (operation) =>
        operation?.companyId === config.companyId
    );

    const authorizedOperations = companyOperations.filter(
      (operation) =>
        config.allowedTables.includes(operation?.table)
    );

    result.skipped =
      pendingOperations.length -
      authorizedOperations.length;

    const batch = authorizedOperations.slice(
      0,
      config.batchSize
    );

    for (const operation of batch) {
      if (!isBrowserOnline()) {
        result.failed += 1;
        result.processed += 1;

        addOperationResult(
          result,
          operation,
          "failed",
          "Conexión perdida durante la sincronización."
        );

        break;
      }

      await synchronizeSingleOperation(
        operation,
        config,
        result
      );
    }

    result.success = result.failed === 0;

    engineState.totalSucceeded += result.succeeded;
    engineState.totalFailed += result.failed;

    engineState.lastResult = {
      processed: result.processed,
      succeeded: result.succeeded,
      failed: result.failed,
      skipped: result.skipped,
    };

    return result;

  } catch (error) {
    engineState.lastError =
      error?.message || "Error de sincronización.";

    result.success = false;

    result.error = engineState.lastError;

    return result;

  } finally {
    result.finishedAt = new Date().toISOString();

    engineState.running = false;
    engineState.lastFinishedAt = result.finishedAt;
  }
}

// --------------------------------------------------
// ESTADO DEL MOTOR
// --------------------------------------------------

export function getSyncEngineStatus() {
  return {
    ...engineState,
    running: engineState.running,
    online: isBrowserOnline(),
    supabaseAvailable: Boolean(
      supabaseReady && supabase
    ),
    busy: Boolean(activeSyncPromise),
  };
}

// --------------------------------------------------
// SINCRONIZACIÓN MANUAL
// --------------------------------------------------

export async function forceSync(options = {}) {
  return syncPendingOperations(options);
}

// --------------------------------------------------
// COMPROBACIÓN DE DISPONIBILIDAD
// --------------------------------------------------

export function canSynchronize() {
  return Boolean(
    supabaseReady &&
    supabase &&
    isBrowserOnline() &&
    !engineState.running
  );
}

// --------------------------------------------------
// REINICIO DE ESTADÍSTICAS
// --------------------------------------------------

export function resetSyncEngineStatistics() {
  if (engineState.running) {
    throw new Error(
      "No se pueden reiniciar las estadísticas durante una sincronización."
    );
  }

  engineState.totalProcessed = 0;
  engineState.totalSucceeded = 0;
  engineState.totalFailed = 0;
  engineState.lastResult = null;
  engineState.lastError = null;

  return getSyncEngineStatus();
}