/**
 * SPECULA BUSINESS 3.0
 * Company Context
 *
 * Contexto empresarial y de usuario.
 *
 * Responsabilidades:
 * - Mantener la empresa activa.
 * - Mantener el usuario autenticado.
 * - Gestionar roles y permisos.
 * - Evitar cambios de empresa no autorizados.
 * - Proporcionar contexto centralizado a los módulos.
 * - Notificar cambios de contexto.
 *
 * SEGURIDAD:
 * Este módulo no sustituye a Supabase RLS.
 * Los permisos del frontend mejoran la experiencia,
 * pero la autorización real debe validarse en backend.
 *
 * El contexto se mantiene en memoria.
 * No se guardan roles ni permisos como fuente de autoridad
 * en localStorage.
 */

// --------------------------------------------------
// ESTADO
// --------------------------------------------------

const contextState = {
  initialized: false,
  user: null,
  company: null,
  role: null,
  permissions: [],
  companies: [],
  updatedAt: null,
};

const listeners = new Set();

// --------------------------------------------------
// UTILIDADES
// --------------------------------------------------

function createTimestamp() {
  return new Date().toISOString();
}

function clone(value) {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }

  return value;
}

function normalizeId(value, label) {
  if (
    typeof value !== "string" ||
    value.trim().length === 0
  ) {
    throw new Error(
      `SPECULA: identificador de ${label} no válido.`
    );
  }

  return value.trim();
}

function normalizePermissions(permissions) {
  if (!Array.isArray(permissions)) {
    return [];
  }

  return [
    ...new Set(
      permissions.filter(
        (permission) =>
          typeof permission === "string" &&
          permission.trim().length > 0
      ).map((permission) => permission.trim())
    ),
  ];
}

function normalizeCompany(company) {
  if (!company || typeof company !== "object") {
    throw new Error(
      "SPECULA: los datos de la empresa no son válidos."
    );
  }

  const id = normalizeId(
    company.id ?? company.empresa_id ?? company.company_id,
    "empresa"
  );

  return {
    ...clone(company),
    id,
  };
}

function normalizeUser(user) {
  if (!user || typeof user !== "object") {
    throw new Error(
      "SPECULA: los datos del usuario no son válidos."
    );
  }

  const id = normalizeId(
    user.id ?? user.user_id,
    "usuario"
  );

  return {
    ...clone(user),
    id,
  };
}

// --------------------------------------------------
// NOTIFICACIONES
// --------------------------------------------------

function notifyListeners() {
  const snapshot = getCompanyContext();

  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch (error) {
      console.error(
        "[SPECULA CONTEXT] Error en suscriptor:",
        error
      );
    }
  }
}

function updateTimestamp() {
  contextState.updatedAt = createTimestamp();
}

// --------------------------------------------------
// INICIALIZAR CONTEXTO
// --------------------------------------------------

export function initializeCompanyContext({
  user,
  company,
  role = null,
  permissions = [],
  companies = [],
} = {}) {
  const normalizedUser = normalizeUser(user);
  const normalizedCompany = normalizeCompany(company);

  contextState.user = normalizedUser;
  contextState.company = normalizedCompany;
  contextState.role =
    typeof role === "string" ? role : null;

  contextState.permissions =
    normalizePermissions(permissions);

  contextState.companies = companies.map(
    normalizeCompany
  );

  // Garantizamos que la empresa activa forma parte
  // de las empresas disponibles para este usuario.
  if (
    !contextState.companies.some(
      (item) => item.id === normalizedCompany.id
    )
  ) {
    contextState.companies.unshift(
      normalizedCompany
    );
  }

  contextState.initialized = true;

  updateTimestamp();
  notifyListeners();

  return getCompanyContext();
}

// --------------------------------------------------
// OBTENER CONTEXTO COMPLETO
// --------------------------------------------------

export function getCompanyContext() {
  return {
    initialized: contextState.initialized,
    user: contextState.user
      ? clone(contextState.user)
      : null,
    company: contextState.company
      ? clone(contextState.company)
      : null,
    role: contextState.role,
    permissions: [...contextState.permissions],
    companies: clone(contextState.companies),
    updatedAt: contextState.updatedAt,
  };
}

// --------------------------------------------------
// OBTENER EMPRESA ACTIVA
// --------------------------------------------------

export function getActiveCompany() {
  return contextState.company
    ? clone(contextState.company)
    : null;
}

export function getActiveCompanyId() {
  return contextState.company?.id ?? null;
}

// --------------------------------------------------
// OBTENER USUARIO ACTIVO
// --------------------------------------------------

export function getActiveUser() {
  return contextState.user
    ? clone(contextState.user)
    : null;
}

export function getActiveUserId() {
  return contextState.user?.id ?? null;
}

// --------------------------------------------------
// OBTENER ROL
// --------------------------------------------------

export function getActiveRole() {
  return contextState.role;
}

// --------------------------------------------------
// COMPROBACIONES
// --------------------------------------------------

export function isCompanyContextInitialized() {
  return Boolean(
    contextState.initialized &&
    contextState.user?.id &&
    contextState.company?.id
  );
}

export function requireCompanyContext() {
  if (!isCompanyContextInitialized()) {
    throw new Error(
      "SPECULA: no existe un contexto empresarial activo."
    );
  }

  return getCompanyContext();
}

export function requireActiveCompanyId() {
  requireCompanyContext();

  return contextState.company.id;
}

export function requireActiveUserId() {
  requireCompanyContext();

  return contextState.user.id;
}

// --------------------------------------------------
// CAMBIAR EMPRESA ACTIVA
// --------------------------------------------------

export function setActiveCompany(companyId) {
  requireCompanyContext();

  companyId = normalizeId(
    companyId,
    "empresa"
  );

  const selectedCompany =
    contextState.companies.find(
      (company) => company.id === companyId
    );

  if (!selectedCompany) {
    throw new Error(
      "SPECULA: no tienes acceso a la empresa seleccionada."
    );
  }

  contextState.company = clone(selectedCompany);

  updateTimestamp();
  notifyListeners();

  return getActiveCompany();
}

// --------------------------------------------------
// ACTUALIZAR EMPRESAS DISPONIBLES
// --------------------------------------------------

export function setAvailableCompanies(companies) {
  requireCompanyContext();

  if (!Array.isArray(companies)) {
    throw new Error(
      "SPECULA: la lista de empresas no es válida."
    );
  }

  const normalizedCompanies = companies.map(
    normalizeCompany
  );

  const uniqueCompanies = [
    ...new Map(
      normalizedCompanies.map(
        (company) => [company.id, company]
      )
    ).values(),
  ];

  const activeStillAvailable =
    uniqueCompanies.some(
      (company) =>
        company.id === contextState.company.id
    );

  if (!activeStillAvailable) {
    throw new Error(
      "SPECULA: la empresa activa no aparece entre las empresas autorizadas."
    );
  }

  contextState.companies = uniqueCompanies;

  updateTimestamp();
  notifyListeners();

  return clone(contextState.companies);
}

// --------------------------------------------------
// ACTUALIZAR DATOS DEL USUARIO
// --------------------------------------------------

export function updateActiveUser(user) {
  requireCompanyContext();

  const normalizedUser = normalizeUser(user);

  if (normalizedUser.id !== contextState.user.id) {
    throw new Error(
      "SPECULA: no se puede sustituir el usuario autenticado desde este método."
    );
  }

  contextState.user = {
    ...contextState.user,
    ...normalizedUser,
  };

  updateTimestamp();
  notifyListeners();

  return getActiveUser();
}

// --------------------------------------------------
// ACTUALIZAR ROL Y PERMISOS
// --------------------------------------------------

export function updateCompanyAuthorization({
  role,
  permissions,
} = {}) {
  requireCompanyContext();

  if (role !== undefined) {
    if (
      role !== null &&
      typeof role !== "string"
    ) {
      throw new Error(
        "SPECULA: rol no válido."
      );
    }

    contextState.role = role;
  }

  if (permissions !== undefined) {
    contextState.permissions =
      normalizePermissions(permissions);
  }

  updateTimestamp();
  notifyListeners();

  return {
    role: contextState.role,
    permissions: [...contextState.permissions],
  };
}

// --------------------------------------------------
// PERMISOS
// --------------------------------------------------

export function getActivePermissions() {
  return [...contextState.permissions];
}

export function hasPermission(permission) {
  if (!isCompanyContextInitialized()) {
    return false;
  }

  if (
    typeof permission !== "string" ||
    !permission.trim()
  ) {
    return false;
  }

  return (
    contextState.permissions.includes("*") ||
    contextState.permissions.includes(
      permission.trim()
    )
  );
}

export function hasAnyPermission(permissions = []) {
  if (!Array.isArray(permissions)) {
    return false;
  }

  return permissions.some(hasPermission);
}

export function hasAllPermissions(permissions = []) {
  if (!Array.isArray(permissions)) {
    return false;
  }

  return permissions.every(hasPermission);
}

export function requirePermission(permission) {
  if (!hasPermission(permission)) {
    throw new Error(
      `SPECULA: no tienes permiso para realizar esta acción (${permission}).`
    );
  }

  return true;
}

export function requireAnyPermission(permissions = []) {
  if (!hasAnyPermission(permissions)) {
    throw new Error(
      "SPECULA: no tienes los permisos necesarios."
    );
  }

  return true;
}

// --------------------------------------------------
// ROLES
// --------------------------------------------------

export function hasRole(role) {
  if (!isCompanyContextInitialized()) {
    return false;
  }

  if (Array.isArray(role)) {
    return role.includes(contextState.role);
  }

  return contextState.role === role;
}

export function requireRole(role) {
  if (!hasRole(role)) {
    throw new Error(
      "SPECULA: tu rol no permite realizar esta operación."
    );
  }

  return true;
}

// --------------------------------------------------
// AISLAMIENTO EMPRESARIAL
// --------------------------------------------------

export function assertCompanyAccess(companyId) {
  requireCompanyContext();

  companyId = normalizeId(
    companyId,
    "empresa"
  );

  if (companyId !== contextState.company.id) {
    throw new Error(
      "SPECULA: acceso denegado. El registro no pertenece a la empresa activa."
    );
  }

  return true;
}

export function getCompanyScopedData(data) {
  requireCompanyContext();

  if (!data || typeof data !== "object") {
    throw new Error(
      "SPECULA: los datos proporcionados no son válidos."
    );
  }

  const companyId = contextState.company.id;

  if (Array.isArray(data)) {
    return data.filter((item) => {
      const itemCompanyId =
        item?.empresa_id ??
        item?.company_id ??
        item?.companyId;

      return itemCompanyId === companyId;
    });
  }

  const itemCompanyId =
    data.empresa_id ??
    data.company_id ??
    data.companyId;

  if (
    itemCompanyId !== undefined &&
    itemCompanyId !== companyId
  ) {
    throw new Error(
      "SPECULA: los datos pertenecen a otra empresa."
    );
  }

  return {
    ...data,
    empresa_id: companyId,
  };
}

// --------------------------------------------------
// SUSCRIPCIONES
// --------------------------------------------------

export function subscribeCompanyContext(callback) {
  if (typeof callback !== "function") {
    throw new Error(
      "SPECULA: el suscriptor debe ser una función."
    );
  }

  listeners.add(callback);

  return () => {
    listeners.delete(callback);
  };
}

// --------------------------------------------------
// CERRAR CONTEXTO
// --------------------------------------------------

export function clearCompanyContext() {
  contextState.initialized = false;
  contextState.user = null;
  contextState.company = null;
  contextState.role = null;
  contextState.permissions = [];
  contextState.companies = [];

  updateTimestamp();
  notifyListeners();

  return true;
}

// --------------------------------------------------
// ESTADO DEL CONTEXTO
// --------------------------------------------------

export function getCompanyContextStatus() {
  return {
    initialized: isCompanyContextInitialized(),
    hasUser: Boolean(contextState.user?.id),
    hasCompany: Boolean(contextState.company?.id),
    companyId: contextState.company?.id ?? null,
    userId: contextState.user?.id ?? null,
    role: contextState.role,
    permissionCount: contextState.permissions.length,
    availableCompanies: contextState.companies.length,
    updatedAt: contextState.updatedAt,
  };
}