/**
 * SPECULA BUSINESS 3.0
 * Authentication
 *
 * Sistema central de autenticación.
 *
 * Funciones:
 * - Inicio de sesión.
 * - Registro de usuarios.
 * - Cierre de sesión.
 * - Recuperación de contraseña.
 * - Cambio de contraseña.
 * - Consulta de sesión.
 * - Consulta del usuario autenticado.
 * - Escucha de cambios de autenticación.
 * - Gestión de errores.
 *
 * La autorización empresarial se gestiona aparte
 * mediante company-context.js y las políticas RLS.
 */

import {
  supabase,
  supabaseReady,
  getSupabaseClient,
  getCurrentSupabaseSession,
} from "./supabase.js";

import {
  clearCompanyContext,
} from "./company-context.js";

// --------------------------------------------------
// ESTADO
// --------------------------------------------------

const authState = {
  initialized: false,
  user: null,
  session: null,
  loading: false,
  lastError: null,
};

const authListeners = new Set();

let supabaseAuthSubscription = null;
let initializationPromise = null;

// --------------------------------------------------
// UTILIDADES
// --------------------------------------------------

function getClient() {
  const client = getSupabaseClient();

  if (!client || !supabaseReady) {
    throw new Error(
      "SPECULA: Supabase no está configurado correctamente."
    );
  }

  return client;
}

function normalizeEmail(email) {
  if (
    typeof email !== "string" ||
    !email.trim()
  ) {
    throw new Error(
      "Introduce una dirección de correo electrónico válida."
    );
  }

  return email.trim().toLowerCase();
}

function validatePassword(password) {
  if (
    typeof password !== "string" ||
    password.length < 8
  ) {
    throw new Error(
      "La contraseña debe tener al menos 8 caracteres."
    );
  }

  return password;
}

function normalizeUser(user) {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    email: user.email ?? null,
    phone: user.phone ?? null,
    createdAt: user.created_at ?? null,
    lastSignInAt: user.last_sign_in_at ?? null,
    emailConfirmedAt: user.email_confirmed_at ?? null,
    metadata: user.user_metadata ?? {},
    appMetadata: user.app_metadata ?? {},
  };
}

function updateAuthState(session) {
  authState.session = session ?? null;
  authState.user = normalizeUser(session?.user);
  authState.initialized = true;
  authState.loading = false;
  authState.lastError = null;

  notifyAuthListeners();
}

function notifyAuthListeners() {
  const snapshot = getAuthState();

  for (const listener of authListeners) {
    try {
      listener(snapshot);
    } catch (error) {
      console.error(
        "[SPECULA AUTH] Error en suscriptor:",
        error
      );
    }
  }
}

function handleAuthError(error) {
  const message =
    error?.message ||
    "Se ha producido un error de autenticación.";

  authState.lastError = message;

  return {
    success: false,
    error: message,
    code: error?.code ?? null,
    status: error?.status ?? null,
  };
}

// --------------------------------------------------
// ESTADO PÚBLICO
// --------------------------------------------------

export function getAuthState() {
  return {
    initialized: authState.initialized,
    loading: authState.loading,
    authenticated: Boolean(authState.user?.id),
    user: authState.user
      ? { ...authState.user }
      : null,
    lastError: authState.lastError,
  };
}

// --------------------------------------------------
// INICIALIZAR AUTENTICACIÓN
// --------------------------------------------------

export async function initializeAuth() {
  if (initializationPromise) {
    return initializationPromise;
  }

  initializationPromise = (async () => {
    authState.loading = true;

    try {
      const client = getClient();

      // Evitamos registrar varios listeners.
      if (!supabaseAuthSubscription) {
        const { data } =
          client.auth.onAuthStateChange(
            (event, session) => {
              updateAuthState(session);

              if (
                event === "SIGNED_OUT" ||
                event === "USER_DELETED"
              ) {
                clearCompanyContext();
              }
            }
          );

        supabaseAuthSubscription =
          data.subscription;
      }

      const session =
        await getCurrentSupabaseSession();

      updateAuthState(session);

      return {
        success: true,
        authenticated: Boolean(session?.user),
        user: normalizeUser(session?.user),
        session,
      };

    } catch (error) {
      authState.loading = false;
      authState.initialized = true;

      authState.lastError =
        error?.message || "Error al inicializar autenticación.";

      return handleAuthError(error);
    } finally {
      initializationPromise = null;
    }
  })();

  return initializationPromise;
}

// --------------------------------------------------
// INICIAR SESIÓN
// --------------------------------------------------

export async function signIn({
  email,
  password,
} = {}) {
  authState.loading = true;
  authState.lastError = null;

  try {
    email = normalizeEmail(email);

    if (
      typeof password !== "string" ||
      !password
    ) {
      throw new Error(
        "Introduce tu contraseña."
      );
    }

    const client = getClient();

    const { data, error } =
      await client.auth.signInWithPassword({
        email,
        password,
      });

    if (error) {
      throw error;
    }

    updateAuthState(data.session);

    return {
      success: true,
      user: normalizeUser(data.user),
      session: data.session,
    };

  } catch (error) {
    authState.loading = false;

    return handleAuthError(error);
  }
}

// --------------------------------------------------
// REGISTRAR USUARIO
// --------------------------------------------------

export async function signUp({
  email,
  password,
  fullName,
  phone = null,
  metadata = {},
  redirectTo = null,
} = {}) {
  authState.loading = true;
  authState.lastError = null;

  try {
    email = normalizeEmail(email);
    password = validatePassword(password);

    if (
      typeof fullName !== "string" ||
      !fullName.trim()
    ) {
      throw new Error(
        "Debes introducir el nombre completo del usuario."
      );
    }

    const client = getClient();

    const options = {
      data: {
        full_name: fullName.trim(),
        phone,
        ...metadata,
      },
    };

    if (redirectTo) {
      options.emailRedirectTo = redirectTo;
    }

    const { data, error } =
      await client.auth.signUp({
        email,
        password,
        options,
      });

    if (error) {
      throw error;
    }

    if (data.session) {
      updateAuthState(data.session);
    } else {
      authState.loading = false;
    }

    return {
      success: true,
      user: normalizeUser(data.user),
      session: data.session ?? null,
      requiresEmailConfirmation: !data.session,
      message: data.session
        ? "Cuenta creada correctamente."
        : "Cuenta creada. Comprueba tu correo para confirmar el registro.",
    };

  } catch (error) {
    authState.loading = false;

    return handleAuthError(error);
  }
}

// --------------------------------------------------
// CERRAR SESIÓN
// --------------------------------------------------

export async function signOut({
  scope = "local",
} = {}) {
  authState.loading = true;

  try {
    const client = getClient();

    const { error } = await client.auth.signOut({
      scope,
    });

    if (error) {
      throw error;
    }

    updateAuthState(null);

    clearCompanyContext();

    return {
      success: true,
      message: "Sesión cerrada correctamente.",
    };

  } catch (error) {
    authState.loading = false;

    return handleAuthError(error);
  }
}

// --------------------------------------------------
// RECUPERAR CONTRASEÑA
// --------------------------------------------------

export async function requestPasswordRecovery({
  email,
  redirectTo = null,
} = {}) {
  try {
    email = normalizeEmail(email);

    const client = getClient();

    const options = {};

    if (redirectTo) {
      options.redirectTo = redirectTo;
    }

    const { error } =
      await client.auth.resetPasswordForEmail(
        email,
        options
      );

    if (error) {
      throw error;
    }

    return {
      success: true,
      message:
        "Si la dirección está registrada, recibirás instrucciones para recuperar tu contraseña.",
    };

  } catch (error) {
    return handleAuthError(error);
  }
}

// --------------------------------------------------
// ACTUALIZAR CONTRASEÑA
// --------------------------------------------------

export async function updatePassword({
  password,
} = {}) {
  try {
    password = validatePassword(password);

    const client = getClient();

    const { data, error } =
      await client.auth.updateUser({
        password,
      });

    if (error) {
      throw error;
    }

    updateAuthState(authState.session);

    return {
      success: true,
      user: normalizeUser(data.user),
      message: "Contraseña actualizada correctamente.",
    };

  } catch (error) {
    return handleAuthError(error);
  }
}

// --------------------------------------------------
// ACTUALIZAR DATOS DEL PERFIL AUTH
// --------------------------------------------------

export async function updateAuthProfile({
  fullName,
  phone,
  metadata = {},
} = {}) {
  try {
    const client = getClient();

    const attributes = {
      data: {
        ...metadata,
      },
    };

    if (fullName !== undefined) {
      attributes.data.full_name = fullName;
    }

    if (phone !== undefined) {
      attributes.data.phone = phone;
    }

    const { data, error } =
      await client.auth.updateUser(attributes);

    if (error) {
      throw error;
    }

    authState.user = normalizeUser(data.user);

    notifyAuthListeners();

    return {
      success: true,
      user: authState.user,
    };

  } catch (error) {
    return handleAuthError(error);
  }
}

// --------------------------------------------------
// OBTENER SESIÓN ACTUAL
// --------------------------------------------------

export async function getSession() {
  try {
    const client = getClient();

    const { data, error } =
      await client.auth.getSession();

    if (error) {
      throw error;
    }

    updateAuthState(data.session);

    return {
      success: true,
      session: data.session,
      user: normalizeUser(data.session?.user),
    };

  } catch (error) {
    return handleAuthError(error);
  }
}

// --------------------------------------------------
// OBTENER USUARIO ACTUAL
// --------------------------------------------------

export async function getAuthenticatedUser() {
  try {
    const client = getClient();

    const { data, error } =
      await client.auth.getUser();

    if (error) {
      throw error;
    }

    authState.user = normalizeUser(data.user);

    return {
      success: true,
      user: authState.user,
    };

  } catch (error) {
    return handleAuthError(error);
  }
}

// --------------------------------------------------
// ESCUCHAR CAMBIOS DE SESIÓN
// --------------------------------------------------

export function subscribeAuthState(callback) {
  if (typeof callback !== "function") {
    throw new Error(
      "SPECULA: el callback de autenticación no es válido."
    );
  }

  authListeners.add(callback);

  return () => {
    authListeners.delete(callback);
  };
}

// --------------------------------------------------
// COMPROBACIONES
// --------------------------------------------------

export function isAuthenticated() {
  return Boolean(authState.user?.id);
}

export function requireAuthenticatedUser() {
  if (!isAuthenticated()) {
    throw new Error(
      "SPECULA: debes iniciar sesión para continuar."
    );
  }

  return authState.user;
}

export function getAuthenticatedUserId() {
  return authState.user?.id ?? null;
}

// --------------------------------------------------
// LIMPIAR ESTADO LOCAL
// --------------------------------------------------

export function clearAuthState() {
  authState.initialized = false;
  authState.user = null;
  authState.session = null;
  authState.loading = false;
  authState.lastError = null;

  clearCompanyContext();

  notifyAuthListeners();

  return true;
}

// --------------------------------------------------
// DESACTIVAR LISTENER
// --------------------------------------------------

export function unsubscribeAuthState() {
  if (supabaseAuthSubscription) {
    supabaseAuthSubscription.unsubscribe();
    supabaseAuthSubscription = null;
  }

  authListeners.clear();

  return true;
}

// --------------------------------------------------
// INFORMACIÓN DEL SERVICIO
// --------------------------------------------------

export function getAuthServiceStatus() {
  return {
    configured: Boolean(supabaseReady && supabase),
    initialized: authState.initialized,
    authenticated: isAuthenticated(),
    loading: authState.loading,
    hasListener: Boolean(supabaseAuthSubscription),
    lastError: authState.lastError,
  };
}