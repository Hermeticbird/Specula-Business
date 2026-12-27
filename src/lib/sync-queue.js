
/**
 * SPECULA BUSINESS 3.0
 * Offline Synchronization Queue
 *
 * Cola local de operaciones pendientes.
 *
 * Funciones:
 * - Registrar operaciones pendientes.
 * - Mantenerlas almacenadas entre sesiones.
 * - Recuperar operaciones pendientes.
 * - Marcar operaciones como sincronizadas.
 * - Gestionar reintentos y errores.
 * - Evitar duplicados mediante operationId.
 *
 * No contiene claves privadas ni ejecuta escrituras remotas.
 */

const STORAGE_KEY = "specula_business_sync_queue_v3";
const QUEUE_VERSION = 3;

const MAX_RETRIES = 5;
const MAX_ERROR_LENGTH = 1000;

const VALID_OPERATIONS = [
  "INSERT",
  "UPDATE",
  "DELETE",
  "UPSERT",
];

let memoryQueue = [];
let storageWarningShown = false;

// --------------------------------------------------
// 1. UTILIDADES
// --------------------------------------------------

function createId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return [
    Date.now().toString(36),
    Math.random().toString(36).slice(2),
    Math.random().toString(36).slice(2),
  ].join("-");
}

function now() {
  return new Date().toISOString();
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function isBrowser() {
  return typeof window !== "undefined";
}

function normalizeError(error) {
  const message =
    error instanceof Error
      ? error.message
      : String(error ?? "Error desconocido");

  return message.slice(0, MAX_ERROR_LENGTH);
}

// --------------------------------------------------
// 2. ALMACENAMIENTO LOCAL
// --------------------------------------------------

function readQueue() {
  if (!isBrowser()) {
    return clone(memoryQueue);
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return clone(memoryQueue);
    }

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      throw new Error("Formato de cola no válido.");
    }

    return parsed;
  } catch (error) {
    if (!storageWarningShown) {
      console.warn(
        "[SPECULA BUSINESS] No se pudo leer la cola local:",
        error
      );

      storageWarningShown = true;
    }

    return clone(memoryQueue);
  }
}

function writeQueue(queue) {
  memoryQueue = clone(queue);

  if (!isBrowser()) {
    return {
      success: true,
      persistent: false,
      mode: "memory",
    };
  }

  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(queue)
    );

    return {
      success: true,
      persistent: true,
      mode: "localStorage",
    };
  } catch (error) {
    console.error(
      "[SPECULA BUSINESS] No se pudo guardar la cola:",
      error
    );

    return {
      success: false,
      persistent: false,
      mode: "memory",
      error: normalizeError(error),
    };
  }
}

// --------------------------------------------------
// 3. VALIDACIÓN DE OPERACIONES
// --------------------------------------------------

function validateOperation(input) {
  if (!input || typeof input !== "object") {
    throw new Error("La operación debe ser un objeto.");
  }

  const operation = String(
    input.operation ?? ""
  ).toUpperCase();

  if (!VALID_OPERATIONS.includes(operation)) {
    throw new Error(
      `Operación no permitida: ${operation || "vacía"}`
    );
  }

  const table = String(input.table ?? "").trim();

  if (!table) {
    throw new Error("La operación necesita una tabla.");
  }

  if (!/^[a-zA-Z0-9_]+$/.test(table)) {
    throw new Error("Nombre de tabla no válido.");
  }

  const companyId = String(
    input.companyId ?? ""
  ).trim();

  if (!companyId) {
    throw new Error(
      "La operación necesita un companyId."
    );
  }

  if (
    input.payload !== null &&
    input.payload !== undefined &&
    (
      typeof input.payload !== "object" ||
      Array.isArray(input.payload)
    )
  ) {
    throw new Error(
      "El payload debe ser un objeto o null."
    );
  }

  return {
    operation,
    table,
    companyId,
    payload: input.payload
      ? clone(input.payload)
      : null,
    recordId: input.recordId
      ? String(input.recordId)
      : null,
  };
}

// --------------------------------------------------
// 4. REGISTRO DE OPERACIONES
// --------------------------------------------------

export function enqueueSyncOperation(input) {
  const validated = validateOperation(input);

  const queue = readQueue();

  const operationId =
    input.operationId || createId();

  const existing = queue.find(
    (item) => item.operationId === operationId
  );

  if (existing) {
    return {
      success: true,
      duplicated: true,
      operation: clone(existing),
    };
  }

  const operation = {
    id: createId(),
    operationId,

    version: QUEUE_VERSION,

    ...validated,

    status: "pending",

    retries: 0,
    maxRetries: MAX_RETRIES,

    lastError: null,

    createdAt: now(),
    updatedAt: now(),
    syncedAt: null,
  };

  queue.push(operation);

  const result = writeQueue(queue);

  return {
    success: result.success,
    persistent: result.persistent,
    operation: clone(operation),
    error: result.error ?? null,
  };
}

// --------------------------------------------------
// 5. CONSULTA DE LA COLA
// --------------------------------------------------

export function getSyncQueue() {
  return clone(readQueue());
}

export function getPendingSyncOperations(companyId = null) {
  let queue = readQueue();

  queue = queue.filter(
    (item) => item.status === "pending"
  );

  if (companyId) {
    queue = queue.filter(
      (item) => item.companyId === companyId
    );
  }

  return clone(
    queue.sort(
      (a, b) =>
        new Date(a.createdAt) - new Date(b.createdAt)
    )
  );
}

export function getFailedSyncOperations(companyId = null) {
  let queue = readQueue();

  queue = queue.filter(
    (item) => item.status === "failed"
  );

  if (companyId) {
    queue = queue.filter(
      (item) => item.companyId === companyId
    );
  }

  return clone(queue);
}

export function getSyncQueueStats(companyId = null) {
  let queue = readQueue();

  if (companyId) {
    queue = queue.filter(
      (item) => item.companyId === companyId
    );
  }

  return {
    total: queue.length,

    pending: queue.filter(
      (item) => item.status === "pending"
    ).length,

    failed: queue.filter(
      (item) => item.status === "failed"
    ).length,

    syncing: queue.filter(
      (item) => item.status === "syncing"
    ).length,

    synced: queue.filter(
      (item) => item.status === "synced"
    ).length,
  };
}

// --------------------------------------------------
// 6. ESTADO DE SINCRONIZACIÓN
// --------------------------------------------------

export function markSyncing(operationId) {
  return updateOperation(operationId, (item) => {
    if (item.status === "synced") {
      return item;
    }

    item.status = "syncing";
    item.updatedAt = now();

    return item;
  });
}

export function markSyncSuccess(operationId) {
  return updateOperation(operationId, (item) => {
    item.status = "synced";
    item.syncedAt = now();
    item.updatedAt = now();
    item.lastError = null;

    return item;
  });
}

export function markSyncError(operationId, error) {
  return updateOperation(operationId, (item) => {
    item.retries += 1;

    item.lastError = normalizeError(error);
    item.updatedAt = now();

    item.status =
      item.retries >= item.maxRetries
        ? "failed"
        : "pending";

    return item;
  });
}

// --------------------------------------------------
// 7. REINTENTOS
// --------------------------------------------------

export function retryFailedOperation(operationId) {
  return updateOperation(operationId, (item) => {
    if (item.status !== "failed") {
      return item;
    }

    item.status = "pending";
    item.retries = 0;
    item.lastError = null;
    item.updatedAt = now();

    return item;
  });
}

export function retryAllFailedOperations(companyId = null) {
  const queue = readQueue();

  let updated = 0;

  const nextQueue = queue.map((item) => {
    if (
      item.status !== "failed" ||
      (companyId && item.companyId !== companyId)
    ) {
      return item;
    }

    updated += 1;

    return {
      ...item,
      status: "pending",
      retries: 0,
      lastError: null,
      updatedAt: now(),
    };
  });

  const result = writeQueue(nextQueue);

  return {
    success: result.success,
    updated,
  };
}

// --------------------------------------------------
// 8. ACTUALIZACIÓN INTERNA
// --------------------------------------------------

function updateOperation(operationId, updater) {
  if (!operationId) {
    return {
      success: false,
      error: "Falta operationId.",
    };
  }

  const queue = readQueue();

  const index = queue.findIndex(
    (item) => item.operationId === operationId
  );

  if (index === -1) {
    return {
      success: false,
      error: "Operación no encontrada.",
    };
  }

  const updated = updater({
    ...queue[index],
  });

  queue[index] = updated;

  const result = writeQueue(queue);

  return {
    success: result.success,
    operation: clone(updated),
    error: result.error ?? null,
  };
}

// --------------------------------------------------
// 9. LIMPIEZA DE OPERACIONES
// --------------------------------------------------

export function removeSyncedOperations(
  companyId = null
) {
  const queue = readQueue();

  const nextQueue = queue.filter((item) => {
    if (item.status !== "synced") {
      return true;
    }

    if (
      companyId &&
      item.companyId !== companyId
    ) {
      return true;
    }

    return false;
  });

  const removed = queue.length - nextQueue.length;

  const result = writeQueue(nextQueue);

  return {
    success: result.success,
    removed,
  };
}

export function removeSyncOperation(operationId) {
  const queue = readQueue();

  const nextQueue = queue.filter(
    (item) => item.operationId !== operationId
  );

  if (nextQueue.length === queue.length) {
    return {
      success: false,
      removed: false,
      error: "Operación no encontrada.",
    };
  }

  const result = writeQueue(nextQueue);

  return {
    success: result.success,
    removed: true,
  };
}

// --------------------------------------------------
// 10. DIAGNÓSTICO
// --------------------------------------------------

export function getSyncQueueStatus() {
  const stats = getSyncQueueStats();

  return {
    storageKey: STORAGE_KEY,
    version: QUEUE_VERSION,
    storage: isBrowser()
      ? "localStorage"
      : "memory",
    stats,
    timestamp: now(),
  };
}
