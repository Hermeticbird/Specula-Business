
const APP_NAME = "SPECULA BUSINESS";
const BACKUP_FORMAT = "SPECULA_BUSINESS_BACKUP";
const BACKUP_VERSION = 1;
const STORAGE_KEY = "specula-business-v03";
const MAX_BACKUP_SIZE = 50 * 1024 * 1024;

/**
 * Comprueba que el almacenamiento local está disponible.
 */
function getStorage(storage) {
  const target = storage ?? globalThis.localStorage;

  if (!target) {
    throw new Error("El almacenamiento local no está disponible.");
  }

  return target;
}

/**
 * Comprueba que los datos tienen una estructura JSON válida.
 */
function isValidData(data) {
  return (
    data !== null &&
    typeof data === "object" &&
    (Array.isArray(data) || Object.getPrototypeOf(data) === Object.prototype)
  );
}

/**
 * Genera una fecha legible para los archivos de respaldo.
 */
function getTimestamp(date = new Date()) {
  return date.toISOString();
}

/**
 * Genera el nombre del archivo de respaldo.
 */
function getBackupFilename(date = new Date()) {
  const timestamp = date
    .toISOString()
    .replace(/:/g, "-")
    .replace(/\./g, "-");

  return `SPECULA_BUSINESS_BACKUP_${timestamp}.json`;
}

/**
 * Lee y comprueba los datos guardados actualmente.
 */
export function getStoredData({
  storage,
  storageKey = STORAGE_KEY,
} = {}) {
  const target = getStorage(storage);
  const rawData = target.getItem(storageKey);

  if (rawData === null) {
    throw new Error(
      `No existen datos guardados en ${storageKey}.`
    );
  }

  let data;

  try {
    data = JSON.parse(rawData);
  } catch {
    throw new Error(
      "Los datos locales están dañados o no tienen formato JSON válido."
    );
  }

  if (!isValidData(data)) {
    throw new Error(
      "La estructura de los datos locales no es válida."
    );
  }

  return data;
}

/**
 * Crea una copia de seguridad completa.
 *
 * No modifica los datos originales.
 */
export function createBackup({
  storage,
  storageKey = STORAGE_KEY,
  date = new Date(),
} = {}) {
  const data = getStoredData({
    storage,
    storageKey,
  });

  return {
    format: BACKUP_FORMAT,
    backupVersion: BACKUP_VERSION,

    application: {
      name: APP_NAME,
      version: "0.3.0",
    },

    metadata: {
      createdAt: getTimestamp(date),
      storageKey,
      dataType: Array.isArray(data) ? "array" : "object",
    },

    data,
  };
}

/**
 * Descarga una copia de seguridad en el ordenador.
 */
export function downloadBackup(options = {}) {
  const backup = createBackup(options);

  const content = JSON.stringify(
    backup,
    null,
    2
  );

  const blob = new Blob(
    [content],
    { type: "application/json;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = getBackupFilename();

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  return {
    success: true,
    filename: link.download,
    createdAt: backup.metadata.createdAt,
  };
}

/**
 * Valida la estructura de una copia de seguridad.
 *
 * No restaura ni modifica ningún dato.
 */
export function validateBackup(backup) {
  const errors = [];

  if (!backup || typeof backup !== "object") {
    return {
      valid: false,
      errors: ["El archivo no contiene un objeto válido."],
    };
  }

  if (backup.format !== BACKUP_FORMAT) {
    errors.push("El formato no corresponde a SPECULA BUSINESS.");
  }

  if (backup.backupVersion !== BACKUP_VERSION) {
    errors.push("La versión del formato de copia no es compatible.");
  }

  if (backup.application?.name !== APP_NAME) {
    errors.push("La aplicación de origen no es válida.");
  }

  if (
    !backup.metadata ||
    typeof backup.metadata !== "object"
  ) {
    errors.push("Faltan los metadatos de la copia.");
  }

  if (
    !backup.metadata?.createdAt ||
    Number.isNaN(Date.parse(backup.metadata.createdAt))
  ) {
    errors.push("La fecha de creación no es válida.");
  }

  if (
    typeof backup.metadata?.storageKey !== "string" ||
    !backup.metadata.storageKey.trim()
  ) {
    errors.push("Falta la identificación del almacenamiento.");
  }

  if (!isValidData(backup.data)) {
    errors.push("La estructura de los datos de la copia no es válida.");
  }

  if (
    backup.data &&
    backup.metadata?.dataType !==
      (Array.isArray(backup.data) ? "array" : "object")
  ) {
    errors.push("El tipo de datos no coincide con los metadatos.");
  }

  return {
    valid: errors.length === 0,
    errors,
    info: errors.length === 0
      ? {
          application: backup.application.name,
          version: backup.application.version,
          createdAt: backup.metadata.createdAt,
          storageKey: backup.metadata.storageKey,
          dataType: backup.metadata.dataType,
        }
      : null,
  };
}

/**
 * Lee un archivo JSON seleccionado por el usuario.
 *
 * Comprueba el tamaño y la estructura antes de devolverlo.
 */
export async function readBackupFile(file) {
  if (!file) {
    throw new Error("No se ha seleccionado ningún archivo.");
  }

  if (file.size > MAX_BACKUP_SIZE) {
    throw new Error(
      "El archivo supera el límite permitido de 50 MB."
    );
  }

  if (
    file.type &&
    file.type !== "application/json" &&
    !file.name.toLowerCase().endsWith(".json")
  ) {
    throw new Error("El archivo debe estar en formato JSON.");
  }

  const content = await file.text();

  let backup;

  try {
    backup = JSON.parse(content);
  } catch {
    throw new Error(
      "No se puede leer el archivo. El JSON está dañado."
    );
  }

  const validation = validateBackup(backup);

  if (!validation.valid) {
    throw new Error(
      `Copia no válida:\n${validation.errors.join("\n")}`
    );
  }

  return {
    backup,
    validation,
    filename: file.name,
    size: file.size,
  };
}

/**
 * Restaura una copia de seguridad.
 *
 * IMPORTANTE:
 * - Requiere confirmación explícita.
 * - Valida antes de escribir.
 * - Conserva los datos anteriores en una copia de seguridad
 *   devuelta al llamante para permitir una recuperación.
 */
export function restoreBackup({
  backup,
  confirmed = false,
  storage,
  storageKey = STORAGE_KEY,
} = {}) {
  if (!confirmed) {
    throw new Error(
      "Debes confirmar expresamente la restauración."
    );
  }

  const validation = validateBackup(backup);

  if (!validation.valid) {
    throw new Error(
      `No se puede restaurar la copia:\n${validation.errors.join("\n")}`
    );
  }

  if (backup.metadata.storageKey !== storageKey) {
    throw new Error(
      "La copia pertenece a otro almacenamiento. No se realizará la restauración."
    );
  }

  const target = getStorage(storage);

  // Guardar el estado anterior antes de modificar nada.
  let previousBackup = null;

  const previousRaw = target.getItem(storageKey);

  if (previousRaw !== null) {
    let previousData;

    try {
      previousData = JSON.parse(previousRaw);
    } catch {
      throw new Error(
        "El almacenamiento actual está dañado. No se realizará la restauración."
      );
    }

    if (!isValidData(previousData)) {
      throw new Error(
        "El almacenamiento actual tiene una estructura inválida."
      );
    }

    previousBackup = {
      format: BACKUP_FORMAT,
      backupVersion: BACKUP_VERSION,
      application: {
        name: APP_NAME,
        version: "0.3.0",
      },
      metadata: {
        createdAt: getTimestamp(),
        storageKey,
        dataType: Array.isArray(previousData)
          ? "array"
          : "object",
      },
      data: previousData,
    };
  }

  // Preparar los datos antes de modificar el almacenamiento.
  const restoredData = JSON.stringify(backup.data);

  if (typeof restoredData !== "string") {
    throw new Error("No se pudieron preparar los datos.");
  }

  // Sustitución controlada.
  try {
    target.setItem(storageKey, restoredData);
  } catch (error) {
    throw new Error(
      `No se pudieron guardar los datos restaurados: ${error.message}`
    );
  }

  return {
    success: true,
    restoredAt: getTimestamp(),
    storageKey,
    previousBackup,
  };
}

/**
 * Recupera una copia anterior si una restauración
 * necesita deshacerse.
 */
export function rollbackRestore({
  previousBackup,
  confirmed = false,
  storage,
  storageKey = STORAGE_KEY,
} = {}) {
  if (!previousBackup) {
    throw new Error("No existe una copia anterior para recuperar.");
  }

  return restoreBackup({
    backup: previousBackup,
    confirmed,
    storage,
    storageKey,
  });
}

/**
 * Obtiene información básica de una copia.
 */
export function getBackupInfo(backup) {
  const validation = validateBackup(backup);

  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
    };
  }

  return {
    valid: true,
    application: backup.application.name,
    version: backup.application.version,
    createdAt: backup.metadata.createdAt,
    storageKey: backup.metadata.storageKey,
    dataType: backup.metadata.dataType,
    filename: getBackupFilename(
      new Date(backup.metadata.createdAt)
    ),
  };
}

export const BACKUP_CONFIG = {
  APP_NAME,
  BACKUP_FORMAT,
  BACKUP_VERSION,
  STORAGE_KEY,
  MAX_BACKUP_SIZE,
};
