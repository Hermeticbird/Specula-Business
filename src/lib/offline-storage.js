/**
 * SPECULA BUSINESS 3.0
 * Offline Storage
 *
 * Almacenamiento local persistente mediante IndexedDB.
 *
 * Funciones:
 * - Guardar registros de la aplicación.
 * - Recuperar registros por empresa y módulo.
 * - Guardar fotografías, documentos y archivos Blob.
 * - Mantener metadatos de almacenamiento.
 * - Evitar mezclar información de empresas.
 * - Trabajar sin conexión a Internet.
 * - Proporcionar una alternativa en memoria si IndexedDB
 *   no está disponible.
 *
 * IMPORTANTE:
 * Este módulo no sincroniza con Supabase.
 * La sincronización corresponde a sync-engine.js.
 */

const DATABASE_NAME = "specula-business-offline";
const DATABASE_VERSION = 1;

const STORES = {
  RECORDS: "records",
  FILES: "files",
  METADATA: "metadata",
};

const memoryFallback = {
  records: new Map(),
  files: new Map(),
  metadata: new Map(),
};

let databasePromise = null;
let persistentStorageAvailable = true;

// --------------------------------------------------
// UTILIDADES
// --------------------------------------------------

function createId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `specula-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 11)}`;
}

function nowISO() {
  return new Date().toISOString();
}

function validateCompanyId(companyId) {
  if (
    typeof companyId !== "string" ||
    companyId.trim().length === 0
  ) {
    throw new Error(
      "SPECULA: se necesita un identificador de empresa válido."
    );
  }

  return companyId.trim();
}

function validateStore(storeName) {
  if (!Object.values(STORES).includes(storeName)) {
    throw new Error(
      `SPECULA: almacén no permitido: ${storeName}`
    );
  }

  return storeName;
}

function isIndexedDBAvailable() {
  return (
    typeof indexedDB !== "undefined" &&
    typeof indexedDB.open === "function"
  );
}

function cloneValue(value) {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }

  return value;
}

function getMemoryStore(storeName) {
  return memoryFallback[storeName];
}

function makeScopedKey(companyId, id) {
  return `${companyId}::${id}`;
}

// --------------------------------------------------
// APERTURA DE BASE DE DATOS
// --------------------------------------------------

function openDatabase() {
  if (!isIndexedDBAvailable()) {
    persistentStorageAvailable = false;

    return Promise.resolve(null);
  }

  if (databasePromise) {
    return databasePromise;
  }

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(
      DATABASE_NAME,
      DATABASE_VERSION
    );

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // ----------------------------------------------
      // REGISTROS
      // ----------------------------------------------

      if (!db.objectStoreNames.contains(STORES.RECORDS)) {
        const records = db.createObjectStore(
          STORES.RECORDS,
          { keyPath: "storageId" }
        );

        records.createIndex(
          "companyId",
          "companyId",
          { unique: false }
        );

        records.createIndex(
          "companyTable",
          ["companyId", "table"],
          { unique: false }
        );

        records.createIndex(
          "companyUpdatedAt",
          ["companyId", "updatedAt"],
          { unique: false }
        );
      }

      // ----------------------------------------------
      // ARCHIVOS Y FOTOGRAFÍAS
      // ----------------------------------------------

      if (!db.objectStoreNames.contains(STORES.FILES)) {
        const files = db.createObjectStore(
          STORES.FILES,
          { keyPath: "storageId" }
        );

        files.createIndex(
          "companyId",
          "companyId",
          { unique: false }
        );

        files.createIndex(
          "companyCategory",
          ["companyId", "category"],
          { unique: false }
        );

        files.createIndex(
          "companyRecord",
          ["companyId", "recordId"],
          { unique: false }
        );
      }

      // ----------------------------------------------
      // METADATOS
      // ----------------------------------------------

      if (!db.objectStoreNames.contains(STORES.METADATA)) {
        const metadata = db.createObjectStore(
          STORES.METADATA,
          { keyPath: "storageId" }
        );

        metadata.createIndex(
          "companyId",
          "companyId",
          { unique: false }
        );
      }
    };

    request.onsuccess = () => {
      const db = request.result;

      persistentStorageAvailable = true;

      db.onversionchange = () => {
        db.close();
        databasePromise = null;
      };

      resolve(db);
    };

    request.onerror = () => {
      persistentStorageAvailable = false;
      databasePromise = null;

      reject(
        request.error ||
        new Error("No se pudo abrir la base de datos local.")
      );
    };

    request.onblocked = () => {
      console.warn(
        "[SPECULA OFFLINE] La apertura está bloqueada por otra conexión."
      );
    };
  });

  return databasePromise;
}

// --------------------------------------------------
// TRANSACCIONES
// --------------------------------------------------

async function executeTransaction(
  storeName,
  mode,
  callback
) {
  validateStore(storeName);

  let db;

  try {
    db = await openDatabase();
  } catch (error) {
    console.warn(
      "[SPECULA OFFLINE] Se utilizará almacenamiento temporal:",
      error
    );

    db = null;
  }

  if (!db) {
    const memoryStore = getMemoryStore(storeName);

    return callback(null, memoryStore);
  }

  return new Promise((resolve, reject) => {
    let transaction;

    try {
      transaction = db.transaction(
        storeName,
        mode
      );
    } catch (error) {
      reject(error);
      return;
    }

    const store = transaction.objectStore(storeName);

    let result;

    try {
      result = callback(store, null);
    } catch (error) {
      try {
        transaction.abort();
      } catch {
        // La transacción puede haberse cerrado.
      }

      reject(error);
      return;
    }

    transaction.oncomplete = () => {
      resolve(result);
    };

    transaction.onerror = () => {
      reject(
        transaction.error ||
        new Error("Error en la transacción local.")
      );
    };

    transaction.onabort = () => {
      reject(
        transaction.error ||
        new Error("La transacción local fue cancelada.")
      );
    };
  });
}

// --------------------------------------------------
// OPERACIONES INDEXEDDB
// --------------------------------------------------

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);

    request.onerror = () => {
      reject(
        request.error ||
        new Error("Error al consultar el almacenamiento local.")
      );
    };
  });
}

async function indexedGet(store, key) {
  return requestResult(store.get(key));
}

async function indexedPut(store, value) {
  return requestResult(store.put(value));
}

async function indexedDelete(store, key) {
  return requestResult(store.delete(key));
}

async function indexedGetAll(store) {
  return requestResult(store.getAll());
}

// --------------------------------------------------
// GUARDAR REGISTROS
// --------------------------------------------------

export async function saveOfflineRecord({
  companyId,
  table,
  record,
  id = null,
  module = null,
  syncStatus = "pending",
} = {}) {
  companyId = validateCompanyId(companyId);

  if (
    typeof table !== "string" ||
    !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(table)
  ) {
    throw new Error("Nombre de tabla no válido.");
  }

  if (
    !record ||
    typeof record !== "object" ||
    Array.isArray(record)
  ) {
    throw new Error("El registro no es válido.");
  }

  const recordId =
    id ??
    record.id ??
    createId();

  const timestamp = nowISO();

  const storageId = makeScopedKey(
    companyId,
    `${table}:${recordId}`
  );

  const existing = await getOfflineRecord({
    companyId,
    table,
    id: recordId,
  });

  const entry = {
    storageId,
    id: recordId,
    companyId,
    table,
    module,
    record: cloneValue(record),
    syncStatus,
    createdAt: existing?.createdAt || timestamp,
    updatedAt: timestamp,
  };

  await executeTransaction(
    STORES.RECORDS,
    "readwrite",
    (store, memoryStore) => {
      if (memoryStore) {
        memoryStore.set(
          storageId,
          cloneValue(entry)
        );

        return true;
      }

      return indexedPut(store, entry);
    }
  );

  return entry;
}

// --------------------------------------------------
// RECUPERAR UN REGISTRO
// --------------------------------------------------

export async function getOfflineRecord({
  companyId,
  table,
  id,
} = {}) {
  companyId = validateCompanyId(companyId);

  if (!table || !id) {
    throw new Error(
      "Se necesitan tabla e identificador del registro."
    );
  }

  const storageId = makeScopedKey(
    companyId,
    `${table}:${id}`
  );

  return executeTransaction(
    STORES.RECORDS,
    "readonly",
    async (store, memoryStore) => {
      if (memoryStore) {
        const entry = memoryStore.get(storageId);

        return entry
          ? cloneValue(entry)
          : null;
      }

      const entry = await indexedGet(
        store,
        storageId
      );

      if (!entry || entry.companyId !== companyId) {
        return null;
      }

      return entry;
    }
  );
}

// --------------------------------------------------
// LISTAR REGISTROS DE UNA EMPRESA
// --------------------------------------------------

export async function getOfflineRecords({
  companyId,
  table = null,
  module = null,
  syncStatus = null,
} = {}) {
  companyId = validateCompanyId(companyId);

  return executeTransaction(
    STORES.RECORDS,
    "readonly",
    async (store, memoryStore) => {
      let records;

      if (memoryStore) {
        records = Array.from(memoryStore.values());
      } else {
        records = await indexedGetAll(store);
      }

      return records.filter((entry) => {
        if (entry.companyId !== companyId) {
          return false;
        }

        if (table && entry.table !== table) {
          return false;
        }

        if (module && entry.module !== module) {
          return false;
        }

        if (
          syncStatus &&
          entry.syncStatus !== syncStatus
        ) {
          return false;
        }

        return true;
      }).map(cloneValue);
    }
  );
}

// --------------------------------------------------
// ACTUALIZAR ESTADO DE SINCRONIZACIÓN
// --------------------------------------------------

export async function updateOfflineRecordSyncStatus({
  companyId,
  table,
  id,
  syncStatus,
} = {}) {
  companyId = validateCompanyId(companyId);

  if (!["pending", "synced", "failed"].includes(syncStatus)) {
    throw new Error(
      "Estado de sincronización no permitido."
    );
  }

  const existing = await getOfflineRecord({
    companyId,
    table,
    id,
  });

  if (!existing) {
    return null;
  }

  existing.syncStatus = syncStatus;
  existing.updatedAt = nowISO();

  await executeTransaction(
    STORES.RECORDS,
    "readwrite",
    (store, memoryStore) => {
      if (memoryStore) {
        memoryStore.set(
          existing.storageId,
          cloneValue(existing)
        );

        return true;
      }

      return indexedPut(store, existing);
    }
  );

  return existing;
}

// --------------------------------------------------
// ELIMINAR REGISTRO
// --------------------------------------------------

export async function deleteOfflineRecord({
  companyId,
  table,
  id,
} = {}) {
  companyId = validateCompanyId(companyId);

  const storageId = makeScopedKey(
    companyId,
    `${table}:${id}`
  );

  return executeTransaction(
    STORES.RECORDS,
    "readwrite",
    (store, memoryStore) => {
      if (memoryStore) {
        return memoryStore.delete(storageId);
      }

      return indexedDelete(store, storageId);
    }
  );
}

// --------------------------------------------------
// GUARDAR ARCHIVOS Y FOTOGRAFÍAS
// --------------------------------------------------

export async function saveOfflineFile({
  companyId,
  file,
  id = null,
  recordId = null,
  category = "general",
  name = null,
  mimeType = null,
  metadata = {},
} = {}) {
  companyId = validateCompanyId(companyId);

  if (!file) {
    throw new Error("No se ha proporcionado ningún archivo.");
  }

  const isBlob =
    typeof Blob !== "undefined" &&
    file instanceof Blob;

  if (!isBlob) {
    throw new Error(
      "El archivo debe ser un Blob o File válido."
    );
  }

  const fileId = id || createId();

  const timestamp = nowISO();

  const storageId = makeScopedKey(
    companyId,
    fileId
  );

  const entry = {
    storageId,
    id: fileId,
    companyId,
    recordId,
    category,
    name:
      name ||
      file.name ||
      `archivo-${fileId}`,
    mimeType:
      mimeType ||
      file.type ||
      "application/octet-stream",
    size: file.size,
    blob: file,
    metadata: cloneValue(metadata),
    createdAt: timestamp,
  };

  await executeTransaction(
    STORES.FILES,
    "readwrite",
    (store, memoryStore) => {
      if (memoryStore) {
        memoryStore.set(
          storageId,
          entry
        );

        return true;
      }

      return indexedPut(store, entry);
    }
  );

  return {
    id: entry.id,
    companyId: entry.companyId,
    recordId: entry.recordId,
    category: entry.category,
    name: entry.name,
    mimeType: entry.mimeType,
    size: entry.size,
    createdAt: entry.createdAt,
  };
}

// --------------------------------------------------
// RECUPERAR ARCHIVO
// --------------------------------------------------

export async function getOfflineFile({
  companyId,
  id,
} = {}) {
  companyId = validateCompanyId(companyId);

  if (!id) {
    throw new Error(
      "Se necesita el identificador del archivo."
    );
  }

  const storageId = makeScopedKey(
    companyId,
    id
  );

  return executeTransaction(
    STORES.FILES,
    "readonly",
    async (store, memoryStore) => {
      let entry;

      if (memoryStore) {
        entry = memoryStore.get(storageId);
      } else {
        entry = await indexedGet(
          store,
          storageId
        );
      }

      if (!entry || entry.companyId !== companyId) {
        return null;
      }

      return entry;
    }
  );
}

// --------------------------------------------------
// LISTAR ARCHIVOS
// --------------------------------------------------

export async function getOfflineFiles({
  companyId,
  recordId = null,
  category = null,
} = {}) {
  companyId = validateCompanyId(companyId);

  return executeTransaction(
    STORES.FILES,
    "readonly",
    async (store, memoryStore) => {
      const files = memoryStore
        ? Array.from(memoryStore.values())
        : await indexedGetAll(store);

      return files
        .filter((entry) => {
          if (entry.companyId !== companyId) {
            return false;
          }

          if (
            recordId &&
            entry.recordId !== recordId
          ) {
            return false;
          }

          if (
            category &&
            entry.category !== category
          ) {
            return false;
          }

          return true;
        })
        .map((entry) => ({
          id: entry.id,
          companyId: entry.companyId,
          recordId: entry.recordId,
          category: entry.category,
          name: entry.name,
          mimeType: entry.mimeType,
          size: entry.size,
          createdAt: entry.createdAt,
        }));
    }
  );
}

// --------------------------------------------------
// ELIMINAR ARCHIVO
// --------------------------------------------------

export async function deleteOfflineFile({
  companyId,
  id,
} = {}) {
  companyId = validateCompanyId(companyId);

  const storageId = makeScopedKey(
    companyId,
    id
  );

  return executeTransaction(
    STORES.FILES,
    "readwrite",
    (store, memoryStore) => {
      if (memoryStore) {
        return memoryStore.delete(storageId);
      }

      return indexedDelete(store, storageId);
    }
  );
}

// --------------------------------------------------
// METADATOS
// --------------------------------------------------

export async function saveOfflineMetadata({
  companyId,
  key,
  value,
} = {}) {
  companyId = validateCompanyId(companyId);

  if (
    typeof key !== "string" ||
    key.trim().length === 0
  ) {
    throw new Error("Clave de metadatos no válida.");
  }

  const storageId = makeScopedKey(
    companyId,
    key
  );

  const entry = {
    storageId,
    companyId,
    key,
    value: cloneValue(value),
    updatedAt: nowISO(),
  };

  await executeTransaction(
    STORES.METADATA,
    "readwrite",
    (store, memoryStore) => {
      if (memoryStore) {
        memoryStore.set(
          storageId,
          cloneValue(entry)
        );

        return true;
      }

      return indexedPut(store, entry);
    }
  );

  return entry;
}

export async function getOfflineMetadata({
  companyId,
  key,
} = {}) {
  companyId = validateCompanyId(companyId);

  const storageId = makeScopedKey(
    companyId,
    key
  );

  return executeTransaction(
    STORES.METADATA,
    "readonly",
    async (store, memoryStore) => {
      const entry = memoryStore
        ? memoryStore.get(storageId)
        : await indexedGet(store, storageId);

      if (!entry || entry.companyId !== companyId) {
        return null;
      }

      return cloneValue(entry.value);
    }
  );
}

export async function deleteOfflineMetadata({
  companyId,
  key,
} = {}) {
  companyId = validateCompanyId(companyId);

  const storageId = makeScopedKey(
    companyId,
    key
  );

  return executeTransaction(
    STORES.METADATA,
    "readwrite",
    (store, memoryStore) => {
      if (memoryStore) {
        return memoryStore.delete(storageId);
      }

      return indexedDelete(store, storageId);
    }
  );
}

// --------------------------------------------------
// ESTADÍSTICAS DE ALMACENAMIENTO
// --------------------------------------------------

export async function getOfflineStorageStats({
  companyId,
} = {}) {
  companyId = validateCompanyId(companyId);

  const [records, files] = await Promise.all([
    getOfflineRecords({ companyId }),
    getOfflineFiles({ companyId }),
  ]);

  const totalFileBytes = files.reduce(
    (total, file) => total + (file.size || 0),
    0
  );

  return {
    companyId,
    recordCount: records.length,
    fileCount: files.length,
    totalFileBytes,
    totalFileMegabytes: Number(
      (totalFileBytes / (1024 * 1024)).toFixed(2)
    ),
    persistentStorageAvailable,
    databaseName: DATABASE_NAME,
  };
}

// --------------------------------------------------
// LIMPIEZA DE DATOS DE UNA EMPRESA
// --------------------------------------------------

export async function clearOfflineCompanyData({
  companyId,
  includeFiles = true,
  includeMetadata = true,
} = {}) {
  companyId = validateCompanyId(companyId);

  const storesToClear = [
    STORES.RECORDS,
    ...(includeFiles ? [STORES.FILES] : []),
    ...(includeMetadata ? [STORES.METADATA] : []),
  ];

  const removed = {
    records: 0,
    files: 0,
    metadata: 0,
  };

  for (const storeName of storesToClear) {
    const count = await executeTransaction(
      storeName,
      "readwrite",
      async (store, memoryStore) => {
        const entries = memoryStore
          ? Array.from(memoryStore.entries())
          : await indexedGetAll(store);

        let deleted = 0;

        for (const [key, value] of entries.map(
          (entry) =>
            memoryStore
              ? entry
              : [entry.storageId, entry]
        )) {
          if (value.companyId !== companyId) {
            continue;
          }

          if (memoryStore) {
            memoryStore.delete(key);
          } else {
            store.delete(key);
          }

          deleted += 1;
        }

        return deleted;
      }
    );

    if (storeName === STORES.RECORDS) {
      removed.records = count;
    }

    if (storeName === STORES.FILES) {
      removed.files = count;
    }

    if (storeName === STORES.METADATA) {
      removed.metadata = count;
    }
  }

  return {
    companyId,
    removed,
    completedAt: nowISO(),
  };
}

// --------------------------------------------------
// DISPONIBILIDAD DEL ALMACENAMIENTO
// --------------------------------------------------

export async function getOfflineStorageStatus() {
  let dbAvailable = false;

  try {
    const db = await openDatabase();
    dbAvailable = Boolean(db);
  } catch {
    dbAvailable = false;
  }

  let estimatedQuota = null;
  let estimatedUsage = null;

  if (
    typeof navigator !== "undefined" &&
    navigator.storage &&
    typeof navigator.storage.estimate === "function"
  ) {
    try {
      const estimate =
        await navigator.storage.estimate();

      estimatedQuota = estimate.quota ?? null;
      estimatedUsage = estimate.usage ?? null;
    } catch {
      // La estimación no está disponible.
    }
  }

  return {
    databaseName: DATABASE_NAME,
    indexedDBAvailable: isIndexedDBAvailable(),
    persistentStorageAvailable:
      persistentStorageAvailable && dbAvailable,
    memoryFallbackAvailable: true,
    estimatedQuota,
    estimatedUsage,
    online:
      typeof navigator === "undefined"
        ? true
        : navigator.onLine !== false,
  };
}

// --------------------------------------------------
// CIERRE DE CONEXIÓN
// --------------------------------------------------

export async function closeOfflineDatabase() {
  if (!databasePromise) {
    return true;
  }

  try {
    const db = await databasePromise;

    if (db) {
      db.close();
    }

    databasePromise = null;

    return true;
  } catch {
    databasePromise = null;
    return false;
  }
}