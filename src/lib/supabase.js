
/**
 * SPECULA BUSINESS 3.0
 * Supabase Client
 *
 * Cliente central de conexión con Supabase.
 *
 * Responsabilidades:
 * - Inicializar Supabase de forma segura.
 * - Gestionar sesiones persistentes.
 * - Renovar automáticamente los tokens.
 * - Detectar la configuración ausente o incorrecta.
 * - Permitir trabajar en modo desconectado.
 *
 * IMPORTANTE:
 * Solo utiliza claves públicas (anon / publishable).
 * Nunca introducir service_role ni claves secretas aquí.
 */

import { createClient } from "@supabase/supabase-js";

// --------------------------------------------------
// 1. CONFIGURACIÓN DE ENTORNO
// --------------------------------------------------

const env = import.meta.env ?? {};

const SUPABASE_URL = String(
  env.VITE_SUPABASE_URL ?? ""
).trim();

const SUPABASE_PUBLIC_KEY = String(
  env.VITE_SUPABASE_ANON_KEY ??
  env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  ""
).trim();

// --------------------------------------------------
// 2. VALIDACIÓN
// --------------------------------------------------

function validateSupabaseConfig() {
  if (!SUPABASE_URL) {
    return {
      valid: false,
      reason: "SUPABASE_URL_MISSING",
      message: "Falta VITE_SUPABASE_URL en .env.local.",
    };
  }

  if (!SUPABASE_PUBLIC_KEY) {
    return {
      valid: false,
      reason: "SUPABASE_KEY_MISSING",
      message:
        "Falta VITE_SUPABASE_ANON_KEY o VITE_SUPABASE_PUBLISHABLE_KEY.",
    };
  }

  if (
    SUPABASE_PUBLIC_KEY.toLowerCase().includes("service_role") ||
    SUPABASE_PUBLIC_KEY.startsWith("sb_secret_")
  ) {
    return {
      valid: false,
      reason: "PRIVATE_KEY_NOT_ALLOWED",
      message:
        "Se ha detectado una clave privada. Utiliza exclusivamente una clave pública.",
    };
  }

  try {
    const parsedUrl = new URL(SUPABASE_URL);

    const validProtocol =
      parsedUrl.protocol === "https:" ||
      parsedUrl.hostname === "localhost" ||
      parsedUrl.hostname === "127.0.0.1";

    if (!validProtocol) {
      return {
        valid: false,
        reason: "INVALID_URL_PROTOCOL",
        message: "La URL de Supabase no utiliza un protocolo válido.",
      };
    }

    if (!parsedUrl.hostname) {
      throw new Error("Invalid hostname");
    }
  } catch {
    return {
      valid: false,
      reason: "INVALID_URL",
      message: "La URL de Supabase no tiene un formato válido.",
    };
  }

  return {
    valid: true,
    reason: null,
    message: "Configuración de Supabase válida.",
  };
}

// --------------------------------------------------
// 3. ESTADO DE CONFIGURACIÓN
// --------------------------------------------------

export const supabaseConfig = Object.freeze({
  url: SUPABASE_URL,
  configured: validateSupabaseConfig().valid,
  validation: validateSupabaseConfig(),
});

// --------------------------------------------------
// 4. INICIALIZACIÓN DEL CLIENTE
// --------------------------------------------------

let supabaseInstance = null;

if (supabaseConfig.configured) {
  try {
    supabaseInstance = createClient(
      SUPABASE_URL,
      SUPABASE_PUBLIC_KEY,
      {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          flowType: "pkce",
          storageKey: "specula-business-auth",
        },

        global: {
          headers: {
            "X-Client-Info": "specula-business/3.0.0",
          },
        },

        realtime: {
          params: {
            eventsPerSecond: 10,
          },
        },
      }
    );
  } catch (error) {
    console.error(
      "[SPECULA BUSINESS] Error inicializando Supabase:",
      error
    );
  }
}

// --------------------------------------------------
// 5. EXPORTACIONES PRINCIPALES
// --------------------------------------------------

/**
 * Cliente principal.
 *
 * Puede ser null cuando no existe configuración.
 */
export const supabase = supabaseInstance;

/**
 * Indica si existe un cliente operativo.
 */
export const supabaseReady = Boolean(supabaseInstance);

/**
 * Devuelve el cliente o informa del problema.
 */
export function getSupabaseClient() {
  if (!supabaseInstance) {
    const validation = validateSupabaseConfig();

    throw new Error(
      `[SPECULA BUSINESS] Supabase no disponible: ${validation.message}`
    );
  }

  return supabaseInstance;
}

// --------------------------------------------------
// 6. INFORMACIÓN DEL ESTADO
// --------------------------------------------------

export function getSupabaseStatus() {
  const validation = validateSupabaseConfig();

  return {
    configured: validation.valid,
    connected: Boolean(supabaseInstance),
    url: SUPABASE_URL || null,
    reason: validation.reason,
    message: validation.message,
  };
}

// --------------------------------------------------
// 7. COMPROBACIÓN DE SESIÓN
// --------------------------------------------------

export async function getCurrentSupabaseSession() {
  if (!supabaseInstance) {
    return {
      session: null,
      user: null,
      error: "SUPABASE_NOT_CONFIGURED",
    };
  }

  const { data, error } =
    await supabaseInstance.auth.getSession();

  if (error) {
    return {
      session: null,
      user: null,
      error: error.message,
    };
  }

  return {
    session: data.session,
    user: data.session?.user ?? null,
    error: null,
  };
}
