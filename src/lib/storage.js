
/**
 * SPECULA BUSINESS
 * Central Storage Engine
 *
 * Almacenamiento local inicial con separación por empresa.
 * Preparado para una futura sustitución por Supabase/backend.
 *
 * IMPORTANTE:
 * - localStorage no es una base de datos segura.
 * - La separación por empresa en frontend no sustituye RLS.
 * - La autorización real debe comprobarse siempre en backend.
 */

export const STORAGE_CONFIG = {
  APP_NAME: "SPECULA BUSINESS",
  VERSION: 1,

  // Namespace exclusivo para los datos de cada empresa.
  DATA_PREFIX: "specula-business:data",

  // Clave histórica utilizada por el sistema de backup.
  LEGACY_STORAGE_KEY: "specula-business-v03",

  SNAPSHOT_FORMAT: "SPECULA_BUSINESS_COMPANY_SNAPSHOT",
  SNAPSHOT_VERSION: 1,

  MAX_MODULE_NAME_LENGTH: 80,
  MAX_COMPANY_ID_LENGTH: 150,
  MAX_DATA_SIZE: 50 * 1024 * 1024,
};

/* -------------------------------------------------------
   ERRORES
------------------------------------------------------- */

export class StorageError extends Error {
  constructor(message, code = "STORAGE_ERROR", details = null) {
    super(message);
    this.name = "StorageError";
    this.code = code;
    this.details = details;
  }
}

/* -------------------------------------------------------
   ADAPTADOR DE ALMACENAMIENTO
------------------------------------------------------- */

export function getStorage(customStorage = null) {
  if (customStorage) {
    if (
      typeof customStorage.getItem !== "function" ||
      typeof customStorage.setItem !== "function" ||
      typeof customStorage.removeItem !== "function"
    ) {
      throw new StorageError(
        "El adaptador de almacenamiento no es válido.",
        "INVALID_STORAGE"
      );
    }

    return customStorage;
  }

  try {
    if (typeof globalThis !== "undefined" && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch (error) {
    throw new StorageError(
      "No se puede acceder al almacenamiento local del navegador.",
      "STORAGE_UNAVAILABLE",
      error
    );
  }

  throw new StorageError(
    "El almacenamiento local no está disponible.",
    "STORAGE_UNAVAILABLE"
  );
}

/* -------------------------------------------------------
   VALIDACIONES
------------------------------------------------------- */

function validateCompanyId(companyId) {
  if (
    typeof companyId !== "string" ||
    !companyId.trim() ||
    companyId.length > STORAGE_CONFIG.MAX_COMPANY_ID_LENGTH
  ) {
    throw new StorageError(
      "Es necesario indicar un identificador de empresa válido.",
      "INVALID_COMPANY_ID"
    );
  }

  return companyId.trim();
}

function validateModuleName(module) {
  if (
    typeof module !== "string" ||
    !/^[a-zA-Z0-9_-]+$/.test(module) ||
    module.length > STORAGE_CONFIG.MAX_MODULE_NAME_LENGTH
  ) {
    throw new StorageError(
      "El nombre del módulo no es válido.",
      "INVALID_MODULE"
    );
  }

  return module;
}

function getSize(value) {
  try {
    if (typeof Blob !== "undefined") {
      return new Blob([value]).size;
    }
  } catch {
    // Se utiliza el cálculo aproximado si Blob no está disponible.
  }

  return value.length * 2;
}

function safeParse(value, label = "datos") {
  try {
    return JSON.parse(value);
  } catch (error) {
    throw new StorageError(
      `No se han podido interpretar ${label}. El contenido puede estar dañado.`,
      "INVALID_JSON",
      error
    );
  }
}

function serialize(value) {
  let result;

  try {
    result = JSON.stringify(value);
  } catch (error) {
    throw new StorageError(
      "Los datos no se pueden convertir a formato JSON.",
      "SERIALIZATION_ERROR",
      error
    );
  }

  if (typeof result !== "string") {
    throw new StorageError(
      "No se ha podido generar el contenido para guardar.",
      "SERIALIZATION_ERROR"
    );
  }

  const size = getSize(result);

  if (size > STORAGE_CONFIG.MAX_DATA_SIZE) {
    throw new StorageError(
      "El contenido supera el tamaño máximo permitido.",
      "DATA_TOO_LARGE",
      { size, maximum: STORAGE_CONFIG.MAX_DATA_SIZE }
    );
  }

  return result;
}

function createTimestamp() {
  return new Date().toISOString();
}

/* -------------------------------------------------------
   CLAVES Y NAMESPACES
------------------------------------------------------- */

export function getCompanyStorageKey({ companyId, module }) {
  const validCompanyId = validateCompanyId(companyId);
  const validModule = validateModuleName(module);

  return [
    STORAGE_CONFIG.DATA_PREFIX,
    encodeURIComponent(validCompanyId),
    validModule,
  ].join(":");
}

function getCompanyPrefix(companyId) {
  const validCompanyId = validateCompanyId(companyId);

  return [
    STORAGE_CONFIG.DATA_PREFIX,
    encodeURIComponent(validCompanyId),
    "",
  ].join(":");
}

/* -------------------------------------------------------
   LECTURA
------------------------------------------------------- */

/**
 * Lee los datos de un módulo de una empresa.
 *
 * Si no existen datos:
 * devuelve el valor indicado en fallback.
 *
 * Ejemplo:
 * readData({
 *   companyId: "empresa-123",
 *   module: "customers",
 *   fallback: []
 * })
 */

export function readData({
  companyId,
  module,
  fallback = null,
  storage = null,
} = {}) {
  const adapter = getStorage(storage);
  const key = getCompanyStorageKey({ companyId, module });

  let raw;

  try {
    raw = adapter.getItem(key);
  } catch (error) {
    throw new StorageError(
      "No se han podido leer los datos.",
      "READ_ERROR",
      error
    );
  }

  if (raw === null) {
    return fallback;
  }

  const envelope = safeParse(raw, "los datos almacenados");

  if (
    !envelope ||
    envelope.format !== "SPECULA_BUSINESS_DATA" ||
    envelope.version !== STORAGE_CONFIG.VERSION ||
    envelope.companyId !== companyId ||
    envelope.module !== module ||
    !Object.prototype.hasOwnProperty.call(envelope, "data")
  ) {
    throw new StorageError(
      "La estructura almacenada no es válida o no corresponde a esta empresa.",
      "INVALID_ENVELOPE"
    );
  }

  return envelope.data;
}

/**
 * Devuelve el registro completo de almacenamiento,
 * incluyendo fechas y metadatos.
 */

export function readDataEnvelope({
  companyId,
  module,
  storage = null,
} = {}) {
  const adapter = getStorage(storage);
  const key = getCompanyStorageKey({ companyId, module });

  const raw = adapter.getItem(key);

  if (raw === null) return null;

  const envelope = safeParse(raw, "el registro almacenado");

  if (
    !envelope ||
    envelope.format !== "SPECULA_BUSINESS_DATA" ||
    envelope.companyId !== companyId ||
    envelope.module !== module
  ) {
    throw new StorageError(
      "El registro almacenado no es válido.",
      "INVALID_ENVELOPE"
    );
  }

  return envelope;
}

/* -------------------------------------------------------
   ESCRITURA
------------------------------------------------------- */

/**
 * Guarda los datos de un módulo.
 *
 * expectedUpdatedAt permite detectar modificaciones
 * realizadas desde otra operación o pestaña.
 */

export function writeData({
  companyId,
  module,
  data,
  storage = null,
  expectedUpdatedAt = undefined,
  metadata = {},
} = {}) {
  const adapter = getStorage(storage);
  const key = getCompanyStorageKey({ companyId, module });

  const previousRaw = adapter.getItem(key);
  let previousEnvelope = null;

  if (previousRaw !== null) {
    previousEnvelope = safeParse(
      previousRaw,
      "los datos anteriores"
    );
  }

  if (expectedUpdatedAt !== undefined) {
    const currentUpdatedAt = previousEnvelope?.updatedAt ?? null;

    if (currentUpdatedAt !== expectedUpdatedAt) {
      throw new StorageError(
        "Los datos han cambiado desde la última lectura. Vuelve a cargar la información antes de guardar.",
        "CONCURRENT_MODIFICATION",
        {
          expected: expectedUpdatedAt,
          actual: currentUpdatedAt,
        }
      );
    }
  }

  const now = createTimestamp();

  const envelope = {
    format: "SPECULA_BUSINESS_DATA",
    version: STORAGE_CONFIG.VERSION,
    companyId,
    module,
    createdAt: previousEnvelope?.createdAt || now,
    updatedAt: now,
    metadata: {
      ...metadata,
      updatedAt: now,
    },
    data,
  };

  const serialized = serialize(envelope);

  try {
    adapter.setItem(key, serialized);
  } catch (error) {
    const quotaExceeded =
      error?.name === "QuotaExceededError" ||
      error?.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      error?.code === 22 ||
      error?.code === 1014;

    throw new StorageError(
      quotaExceeded
        ? "El almacenamiento del dispositivo está lleno. Libera espacio o realiza una copia de seguridad."
        : "No se han podido guardar los datos.",
      quotaExceeded ? "STORAGE_QUOTA_EXCEEDED" : "WRITE_ERROR",
      error
    );
  }

  return {
    success: true,
    companyId,
    module,
    key,
    createdAt: envelope.createdAt,
    updatedAt: envelope.updatedAt,
    size: getSize(serialized),
  };
}

/* -------------------------------------------------------
   ACTUALIZACIÓN
------------------------------------------------------- */

/**
 * Actualiza los datos mediante una función.
 *
 * Ejemplo:
 *
 * updateData({
 *   companyId: "empresa-123",
 *   module: "customers",
 *   fallback: [],
 *   updater: (customers) => [...customers, newCustomer]
 * })
 */

export function updateData({
  companyId,
  module,
  updater,
  fallback = null,
  storage = null,
  metadata = {},
} = {}) {
  if (typeof updater !== "function") {
    throw new StorageError(
      "La actualización debe realizarse mediante una función.",
      "INVALID_UPDATER"
    );
  }

  const adapter = getStorage(storage);

  const currentEnvelope = readDataEnvelope({
    companyId,
    module,
    storage: adapter,
  });

  const currentData = currentEnvelope
    ? currentEnvelope.data
    : fallback;

  let nextData;

  try {
    nextData = updater(currentData);
  } catch (error) {
    throw new StorageError(
      "Ha ocurrido un error al actualizar los datos.",
      "UPDATE_CALLBACK_ERROR",
      error
    );
  }

  return writeData({
    companyId,
    module,
    data: nextData,
    storage: adapter,
    expectedUpdatedAt: currentEnvelope?.updatedAt ?? null,
    metadata,
  });
}

/* -------------------------------------------------------
   ELIMINACIÓN DE UN MÓDULO
------------------------------------------------------- */

export function removeData({
  companyId,
  module,
  confirmed = false,
  storage = null,
} = {}) {
  if (confirmed !== true) {
    throw new StorageError(
      "La eliminación requiere confirmación explícita.",
      "CONFIRMATION_REQUIRED"
    );
  }

  const adapter = getStorage(storage);
  const key = getCompanyStorageKey({ companyId, module });

  try {
    adapter.removeItem(key);
  } catch (error) {
    throw new StorageError(
      "No se han podido eliminar los datos.",
      "REMOVE_ERROR",
      error
    );
  }

  return {
    success: true,
    companyId,
    module,
    removedAt: createTimestamp(),
  };
}

/* -------------------------------------------------------
   INVENTARIO DEL ALMACENAMIENTO
------------------------------------------------------- */

/**
 * Muestra el espacio utilizado por SPECULA BUSINESS.
 * No representa la cuota total disponible del navegador.
 */

export function getStorageInfo({
  storage = null,
  companyId = null,
} = {}) {
  const adapter = getStorage(storage);
  const keys = [];

  let totalBytes = 0;

  for (let index = 0; index < adapter.length; index += 1) {
    const key = adapter.key(index);

    if (!key) continue;

    const belongsToApp = key.startsWith(
      `${STORAGE_CONFIG.DATA_PREFIX}:`
    );

    const belongsToCompany = companyId
      ? key.startsWith(getCompanyPrefix(companyId))
      : belongsToApp;

    if (!belongsToCompany) continue;

    const value = adapter.getItem(key) || "";
    const bytes = getSize(key) + getSize(value);

    keys.push({
      key,
      bytes,
    });

    totalBytes += bytes;
  }

  return {
    application: STORAGE_CONFIG.APP_NAME,
    companyId,
    records: keys.length,
    totalBytes,
    totalKilobytes: Number((totalBytes / 1024).toFixed(2)),
    totalMegabytes: Number(
      (totalBytes / (1024 * 1024)).toFixed(3)
    ),
    keys,
    checkedAt: createTimestamp(),
  };
}

/**
 * Lista los módulos almacenados para una empresa.
 */

export function listStorageKeys({
  companyId,
  storage = null,
} = {}) {
  const adapter = getStorage(storage);
  const prefix = getCompanyPrefix(companyId);
  const modules = [];

  for (let index = 0; index < adapter.length; index += 1) {
    const key = adapter.key(index);

    if (!key || !key.startsWith(prefix)) continue;

    const module = key.slice(prefix.length);

    modules.push({
      module,
      key,
    });
  }

  return modules;
}

/* -------------------------------------------------------
   EXPORTACIÓN DE UNA EMPRESA
------------------------------------------------------- */

/**
 * Genera una copia estructurada de los datos de una empresa.
 *
 * No incluye:
 * - Auditoría global.
 * - Permisos globales.
 * - Backups anteriores.
 * - Configuración de otras empresas.
 */

export function getCompanySnapshot({
  companyId,
  storage = null,
} = {}) {
  const adapter = getStorage(storage);
  const validCompanyId = validateCompanyId(companyId);
  const modules = listStorageKeys({
    companyId: validCompanyId,
    storage: adapter,
  });

  const records = {};

  for (const item of modules) {
    const envelope = readDataEnvelope({
      companyId: validCompanyId,
      module: item.module,
      storage: adapter,
    });

    if (envelope) {
      records[item.module] = envelope;
    }
  }

  const snapshot = {
    format: STORAGE_CONFIG.SNAPSHOT_FORMAT,
    version: STORAGE_CONFIG.SNAPSHOT_VERSION,
    application: STORAGE_CONFIG.APP_NAME,
    companyId: validCompanyId,
    createdAt: createTimestamp(),
    moduleCount: Object.keys(records).length,
    modules: records,
  };

  // Comprueba también que la copia completa cabe en el límite.
  serialize(snapshot);

  return snapshot;
}

export function exportCompanyData(options = {}) {
  return getCompanySnapshot(options);
}

/* -------------------------------------------------------
   VALIDACIÓN DE COPIAS DE EMPRESA
------------------------------------------------------- */

export function validateCompanySnapshot(snapshot) {
  const errors = [];

  if (!snapshot || typeof snapshot !== "object") {
    return {
      valid: false,
      errors: ["La copia no contiene un objeto válido."],
    };
  }

  if (snapshot.format !== STORAGE_CONFIG.SNAPSHOT_FORMAT) {
    errors.push("El formato de la copia no es compatible.");
  }

  if (snapshot.version !== STORAGE_CONFIG.SNAPSHOT_VERSION) {
    errors.push("La versión de la copia no es compatible.");
  }

  try {
    validateCompanyId(snapshot.companyId);
  } catch {
    errors.push("El identificador de empresa no es válido.");
  }

  if (
    !snapshot.modules ||
    typeof snapshot.modules !== "object" ||
    Array.isArray(snapshot.modules)
  ) {
    errors.push("La copia no contiene módulos válidos.");
  } else {
    for (const [module, envelope] of Object.entries(snapshot.modules)) {
      try {
        validateModuleName(module);
      } catch {
        errors.push(`Nombre de módulo no válido: ${module}`);
        continue;
      }

      if (
        !envelope ||
        typeof envelope !== "object" ||
        envelope.format !== "SPECULA_BUSINESS_DATA" ||
        envelope.companyId !== snapshot.companyId ||
        envelope.module !== module ||
        !Object.prototype.hasOwnProperty.call(envelope, "data")
      ) {
        errors.push(`Los datos del módulo ${module} no son válidos.`);
      }
    }
  }

  try {
    serialize(snapshot);
  } catch (error) {
    errors.push(error.message);
  }

  return {
    valid: errors.length === 0,
    errors,
    companyId: snapshot.companyId || null,
    moduleCount:
      snapshot.modules && typeof snapshot.modules === "object"
        ? Object.keys(snapshot.modules).length
        : 0,
  };
}

/* -------------------------------------------------------
   IMPORTACIÓN DE UNA EMPRESA
------------------------------------------------------- */

/**
 * Importa una copia completa de una empresa.
 *
 * Requiere:
 * - Copia válida.
 * - Mismo identificador de empresa.
 * - Confirmación explícita.
 *
 * Devuelve una copia anterior para facilitar la recuperación.
 */

export function importCompanyData({
  snapshot,
  companyId,
  confirmed = false,
  storage = null,
} = {}) {
  if (confirmed !== true) {
    throw new StorageError(
      "La importación requiere confirmación explícita.",
      "CONFIRMATION_REQUIRED"
    );
  }

  const validCompanyId = validateCompanyId(companyId);
  const validation = validateCompanySnapshot(snapshot);

  if (!validation.valid) {
    throw new StorageError(
      "La copia no ha superado las comprobaciones.",
      "INVALID_SNAPSHOT",
      validation.errors
    );
  }

  if (snapshot.companyId !== validCompanyId) {
    throw new StorageError(
      "La copia pertenece a otra empresa. No se permite importar datos entre empresas.",
      "COMPANY_MISMATCH"
    );
  }

  const adapter = getStorage(storage);

  // Se guarda el estado anterior antes de modificar nada.
  const previousSnapshot = getCompanySnapshot({
    companyId: validCompanyId,
    storage: adapter,
  });

  const prefix = getCompanyPrefix(validCompanyId);
  const previousRaw = new Map();

  for (const item of listStorageKeys({
    companyId: validCompanyId,
    storage: adapter,
  })) {
    previousRaw.set(item.key, adapter.getItem(item.key));
  }

  try {
    // Preparamos todos los registros antes de escribir.
    const prepared = Object.entries(snapshot.modules).map(
      ([module, envelope]) => ({
        key: getCompanyStorageKey({
          companyId: validCompanyId,
          module,
        }),
        value: serialize({
          ...envelope,
          updatedAt: createTimestamp(),
        }),
      })
    );

    // Se eliminan únicamente los módulos de datos de esta empresa.
    const existingKeys = [];

    for (let index = 0; index < adapter.length; index += 1) {
      const key = adapter.key(index);

      if (key && key.startsWith(prefix)) {
        existingKeys.push(key);
      }
    }

    for (const key of existingKeys) {
      adapter.removeItem(key);
    }

    for (const item of prepared) {
      adapter.setItem(item.key, item.value);
    }
  } catch (error) {
    // Recuperación de mejor esfuerzo si falla la importación.
    try {
      const currentKeys = [];

      for (let index = 0; index < adapter.length; index += 1) {
        const key = adapter.key(index);

        if (key && key.startsWith(prefix)) {
          currentKeys.push(key);
        }
      }

      for (const key of currentKeys) {
        adapter.removeItem(key);
      }

      for (const [key, value] of previousRaw.entries()) {
        adapter.setItem(key, value);
      }
    } catch {
      // Si el navegador no permite recuperar el estado,
      // se comunica el error original y se conserva la copia previa.
    }

    throw new StorageError(
      "La importación ha fallado. Se ha intentado recuperar el estado anterior.",
      "IMPORT_FAILED",
      {
        originalError: error,
        previousSnapshot,
      }
    );
  }

  return {
    success: true,
    companyId: validCompanyId,
    importedModules: Object.keys(snapshot.modules),
    previousSnapshot,
    importedAt: createTimestamp(),
  };
}

/* -------------------------------------------------------
   ELIMINACIÓN COMPLETA DE DATOS DE UNA EMPRESA
------------------------------------------------------- */

/**
 * Elimina exclusivamente los datos de módulos
 * pertenecientes a una empresa.
 *
 * No elimina auditoría, permisos ni backups globales.
 */

export function clearCompanyData({
  companyId,
  confirmed = false,
  storage = null,
} = {}) {
  if (confirmed !== true) {
    throw new StorageError(
      "La eliminación completa requiere confirmación explícita.",
      "CONFIRMATION_REQUIRED"
    );
  }

  const adapter = getStorage(storage);
  const prefix = getCompanyPrefix(companyId);
  const keysToRemove = [];

  for (let index = 0; index < adapter.length; index += 1) {
    const key = adapter.key(index);

    if (key && key.startsWith(prefix)) {
      keysToRemove.push(key);
    }
  }

  for (const key of keysToRemove) {
    adapter.removeItem(key);
  }

  return {
    success: true,
    companyId,
    removedRecords: keysToRemove.length,
    removedAt: createTimestamp(),
  };
}

/* -------------------------------------------------------
   COMPATIBILIDAD CON DATOS ANTIGUOS
------------------------------------------------------- */

/**
 * Lee la clave histórica utilizada por versiones anteriores.
 * No modifica ni elimina los datos originales.
 */

export function readLegacyData({
  storage = null,
} = {}) {
  const adapter = getStorage(storage);

  const raw = adapter.getItem(
    STORAGE_CONFIG.LEGACY_STORAGE_KEY
  );

  if (raw === null) {
    return {
      exists: false,
      data: null,
      key: STORAGE_CONFIG.LEGACY_STORAGE_KEY,
    };
  }

  return {
    exists: true,
    data: safeParse(raw, "los datos históricos"),
    key: STORAGE_CONFIG.LEGACY_STORAGE_KEY,
    size: getSize(raw),
  };
}

/**
 * Migración manual y controlada de datos antiguos.
 *
 * El desarrollador debe proporcionar transform(data)
 * para adaptar la estructura antigua al módulo nuevo.
 *
 * Nunca elimina la clave histórica.
 */

export function migrateLegacyData({
  companyId,
  module,
  transform,
  confirmed = false,
  storage = null,
} = {}) {
  if (confirmed !== true) {
    throw new StorageError(
      "La migración requiere confirmación explícita.",
      "CONFIRMATION_REQUIRED"
    );
  }

  if (typeof transform !== "function") {
    throw new StorageError(
      "Es necesario proporcionar una función de transformación de datos.",
      "INVALID_TRANSFORM"
    );
  }

  const adapter = getStorage(storage);

  const targetKey = getCompanyStorageKey({
    companyId,
    module,
  });

  if (adapter.getItem(targetKey) !== null) {
    throw new StorageError(
      "El módulo de destino ya contiene datos. No se sobrescribirá automáticamente.",
      "TARGET_NOT_EMPTY"
    );
  }

  const legacy = readLegacyData({
    storage: adapter,
  });

  if (!legacy.exists) {
    throw new StorageError(
      "No se han encontrado datos históricos para migrar.",
      "LEGACY_DATA_NOT_FOUND"
    );
  }

  let transformedData;

  try {
    transformedData = transform(legacy.data);
  } catch (error) {
    throw new StorageError(
      "No se han podido adaptar los datos históricos.",
      "MIGRATION_TRANSFORM_ERROR",
      error
    );
  }

  const result = writeData({
    companyId,
    module,
    data: transformedData,
    storage: adapter,
    metadata: {
      migratedFrom: STORAGE_CONFIG.LEGACY_STORAGE_KEY,
      migrationDate: createTimestamp(),
    },
  });

  return {
    success: true,
    companyId,
    module,
    legacyKey: STORAGE_CONFIG.LEGACY_STORAGE_KEY,
    legacyPreserved: true,
    result,
  };
}

/* -------------------------------------------------------
   UTILIDADES
------------------------------------------------------- */

/**
 * Comprueba si un módulo tiene datos guardados.
 */

export function hasStoredData({
  companyId,
  module,
  storage = null,
} = {}) {
  const adapter = getStorage(storage);
  const key = getCompanyStorageKey({ companyId, module });

  return adapter.getItem(key) !== null;
}

/**
 * Devuelve los módulos de datos de una empresa.
 */

export function getCompanyStorageSummary({
  companyId,
  storage = null,
} = {}) {
  const adapter = getStorage(storage);

  const modules = listStorageKeys({
    companyId,
    storage: adapter,
  });

  const info = getStorageInfo({
    companyId,
    storage: adapter,
  });

  return {
    companyId,
    moduleCount: modules.length,
    modules: modules.map((item) => item.module),
    storage: info,
    generatedAt: createTimestamp(),
  };
}
