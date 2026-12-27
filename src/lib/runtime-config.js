
/**
 * ============================================================
 * SPECULA BUSINESS 3.0
 * RUNTIME CONFIGURATION
 * ============================================================
 *
 * Configuración central del entorno de ejecución.
 *
 * Responsabilidades:
 * - Identificar el entorno de ejecución.
 * - Gestionar configuración pública de Supabase.
 * - Detectar capacidades offline.
 * - Centralizar parámetros de sincronización.
 * - Evitar configuraciones dispersas.
 * - Proporcionar información de diagnóstico.
 *
 * IMPORTANTE:
 * Nunca introducir aquí claves privadas, service_role,
 * contraseñas ni secretos de proveedores externos.
 *
 * Las credenciales privadas deben permanecer en el backend.
 * ============================================================
 */

const env = import.meta.env ?? {};

function readBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  return ["true", "1", "yes", "on"].includes(
    String(value).trim().toLowerCase()
  );
}

function readNumber(value, fallback, min, max) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, number));
}

function readString(value, fallback = "") {
  if (typeof value !== "string") {
    return fallback;
  }

  return value.trim();
}

const mode = readString(
  env.MODE,
  "development"
);

const isDevelopment = mode === "development";
const isProduction = mode === "production";

const supabaseUrl = readString(
  env.VITE_SUPABASE_URL
).replace(/\/+$/, "");

const supabaseAnonKey = readString(
  env.VITE_SUPABASE_ANON_KEY
);

const runtimeConfig = Object.freeze({

  app: Object.freeze({
    name: "SPECULA BUSINESS",
    version: "3.0.0",
    environment: mode,
    development: isDevelopment,
    production: isProduction
  }),

  database: Object.freeze({
    engine: "sqlite",
    localEnabled: true,
    localFirst: true,
    automaticBackup: true
  }),

  supabase: Object.freeze({
    enabled: Boolean(supabaseUrl && supabaseAnonKey),
    url: supabaseUrl,
    anonKey: supabaseAnonKey,
    authEnabled: Boolean(supabaseUrl && supabaseAnonKey),
    syncEnabled: readBoolean(
      env.VITE_SUPABASE_SYNC_ENABLED,
      true
    )
  }),

  offline: Object.freeze({
    enabled: readBoolean(
      env.VITE_OFFLINE_ENABLED,
      true
    ),
    queueEnabled: true,
    retryEnabled: true
  }),

  synchronization: Object.freeze({
    enabled: readBoolean(
      env.VITE_SYNC_ENABLED,
      true
    ),

    intervalMs: readNumber(
      env.VITE_SYNC_INTERVAL_MS,
      30000,
      5000,
      3600000
    ),

    maxRetries: readNumber(
      env.VITE_SYNC_MAX_RETRIES,
      5,
      1,
      20
    ),

    batchSize: readNumber(
      env.VITE_SYNC_BATCH_SIZE,
      100,
      1,
      1000
    )
  }),

  integrations: Object.freeze({
    masterEnabled: true,
    comercialEnabled: true,
    aiEnabled: readBoolean(
      env.VITE_AI_ENABLED,
      false
    )
  }),

  security: Object.freeze({
    auditEnabled: true,
    companyIsolation: true,
    requireAuthenticatedSession: true,
    privateCredentialsInFrontend: false
  })

});

/**
 * Devuelve una copia segura del estado de configuración.
 * Nunca expone la clave pública completa.
 */
export function getRuntimeStatus() {
  return {
    application: runtimeConfig.app.name,
    version: runtimeConfig.app.version,
    environment: runtimeConfig.app.environment,

    database: {
      engine: runtimeConfig.database.engine,
      localEnabled: runtimeConfig.database.localEnabled
    },

    supabase: {
      enabled: runtimeConfig.supabase.enabled,
      configured: Boolean(
        runtimeConfig.supabase.url &&
        runtimeConfig.supabase.anonKey
      ),
      syncEnabled: runtimeConfig.supabase.syncEnabled
    },

    offline: {
      enabled: runtimeConfig.offline.enabled,
      queueEnabled: runtimeConfig.offline.queueEnabled
    },

    synchronization: {
      enabled: runtimeConfig.synchronization.enabled,
      intervalMs: runtimeConfig.synchronization.intervalMs,
      maxRetries: runtimeConfig.synchronization.maxRetries
    },

    integrations: {
      master: runtimeConfig.integrations.masterEnabled,
      comercial: runtimeConfig.integrations.comercialEnabled,
      ai: runtimeConfig.integrations.aiEnabled
    }
  };
}

/**
 * Comprueba los requisitos básicos del entorno.
 */
export function validateRuntimeConfig() {
  const errors = [];
  const warnings = [];

  if (
    runtimeConfig.supabase.enabled &&
    !runtimeConfig.supabase.url.startsWith("https://")
  ) {
    errors.push(
      "La URL de Supabase debe utilizar HTTPS."
    );
  }

  if (
    runtimeConfig.supabase.enabled &&
    !runtimeConfig.supabase.anonKey
  ) {
    errors.push(
      "Falta la clave pública de Supabase."
    );
  }

  if (!runtimeConfig.supabase.enabled) {
    warnings.push(
      "Supabase no está configurado. La conexión cloud no estará disponible."
    );
  }

  if (!runtimeConfig.offline.enabled) {
    warnings.push(
      "El funcionamiento offline está desactivado."
    );
  }

  if (
    runtimeConfig.synchronization.enabled &&
    !runtimeConfig.supabase.enabled
  ) {
    warnings.push(
      "La sincronización está configurada, pero Supabase no está disponible."
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

export { runtimeConfig };

export default runtimeConfig;
