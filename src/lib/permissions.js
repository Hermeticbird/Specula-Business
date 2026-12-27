
/**
 * SPECULA BUSINESS
 * Permission & Role Engine
 *
 * Motor central de autorización.
 * Preparado para integración con SPECULA MASTER.
 *
 * IMPORTANTE:
 * La autorización definitiva deberá repetirse
 * en el backend y mediante políticas RLS.
 */

const APP_NAME = "SPECULA BUSINESS";
const PERMISSION_VERSION = "1.0.0";

const PERMISSION_STORAGE_KEY = "specula-business-permissions-v01";

/**
 * Módulos disponibles en SPECULA BUSINESS.
 */
export const MODULES = {
  DASHBOARD: "dashboard",
  ACCOUNTING: "accounting",
  INVOICES: "invoices",
  CUSTOMERS: "customers",
  SUPPLIERS: "suppliers",
  EXPENSES: "expenses",
  INCOME: "income",
  TREASURY: "treasury",
  BANKING: "banking",
  TAXES: "taxes",
  REPORTS: "reports",
  EMPLOYEES: "employees",
  TECHNICIANS: "technicians",
  PROJECTS: "projects",
  COMMERCIAL: "commercial",
  INVENTORY: "inventory",
  DOCUMENTS: "documents",
  PAYROLL: "payroll",
  SETTINGS: "settings",
  AUDIT: "audit",
  BACKUPS: "backups",
  AUTOMATIONS: "automations",
  INTEGRATIONS: "integrations",
  SPECULA_AI: "specula_ai",
};

/**
 * Acciones disponibles.
 */
export const ACTIONS = {
  VIEW: "view",
  CREATE: "create",
  EDIT: "edit",
  DELETE: "delete",
  EXPORT: "export",
  IMPORT: "import",
  APPROVE: "approve",
  MANAGE: "manage",
  CONFIGURE: "configure",
};

/**
 * Genera un permiso.
 *
 * Ejemplo: invoices.create
 */
export function permissionKey(module, action) {
  return `${module}.${action}`;
}

/**
 * Catálogo central de permisos.
 */
export const PERMISSIONS = Object.freeze(
  Object.fromEntries(
    Object.values(MODULES).flatMap((module) =>
      Object.values(ACTIONS).map((action) => {
        const key = permissionKey(module, action);

        return [
          key,
          {
            key,
            module,
            action,
          },
        ];
      })
    )
  )
);

/**
 * Permisos predeterminados por rol.
 *
 * Los roles son plantillas iniciales.
 * Cada empresa podrá personalizarlos.
 */
const ROLE_DEFINITIONS = {
  platform_owner: {
    label: "Propietario de plataforma",
    description: "Gestión administrativa del ecosistema.",
    systemRole: true,
    permissions: [
      "dashboard.view",
      "settings.view",
      "settings.manage",
      "integrations.view",
      "integrations.manage",
      "audit.view",
      "reports.view",
    ],
  },

  company_admin: {
    label: "Administrador de empresa",
    description: "Administración general de la empresa.",
    systemRole: true,
    permissions: [
      "dashboard.view",

      "accounting.view",
      "accounting.create",
      "accounting.edit",
      "accounting.delete",
      "accounting.export",

      "invoices.view",
      "invoices.create",
      "invoices.edit",
      "invoices.delete",
      "invoices.export",
      "invoices.import",
      "invoices.approve",

      "customers.view",
      "customers.create",
      "customers.edit",
      "customers.delete",
      "customers.export",

      "suppliers.view",
      "suppliers.create",
      "suppliers.edit",
      "suppliers.delete",
      "suppliers.export",

      "expenses.view",
      "expenses.create",
      "expenses.edit",
      "expenses.delete",
      "expenses.approve",

      "income.view",
      "income.create",
      "income.edit",
      "income.delete",

      "treasury.view",
      "treasury.create",
      "treasury.edit",
      "treasury.export",

      "banking.view",
      "banking.manage",

      "taxes.view",
      "taxes.create",
      "taxes.edit",
      "taxes.export",

      "reports.view",
      "reports.export",

      "employees.view",
      "employees.create",
      "employees.edit",
      "employees.delete",
      "employees.manage",

      "technicians.view",
      "technicians.create",
      "technicians.edit",
      "technicians.delete",

      "projects.view",
      "projects.create",
      "projects.edit",
      "projects.delete",

      "commercial.view",

      "inventory.view",
      "inventory.create",
      "inventory.edit",
      "inventory.delete",

      "documents.view",
      "documents.create",
      "documents.edit",
      "documents.delete",
      "documents.export",

      "payroll.view",

      "settings.view",
      "settings.edit",

      "audit.view",
      "backups.view",
      "backups.create",
      "backups.restore",

      "automations.view",
      "automations.manage",

      "integrations.view",
      "integrations.manage",

      "specula_ai.view",
      "specula_ai.use",
    ],
  },

  administration: {
    label: "Responsable de administración",
    description: "Gestión documental, clientes y facturación.",
    systemRole: true,
    permissions: [
      "dashboard.view",

      "invoices.view",
      "invoices.create",
      "invoices.edit",
      "invoices.export",

      "customers.view",
      "customers.create",
      "customers.edit",
      "customers.export",

      "suppliers.view",
      "suppliers.create",
      "suppliers.edit",

      "expenses.view",
      "expenses.create",
      "expenses.edit",

      "income.view",

      "projects.view",
      "projects.create",
      "projects.edit",

      "documents.view",
      "documents.create",
      "documents.edit",
      "documents.export",

      "reports.view",
      "reports.export",
    ],
  },

  financial_manager: {
    label: "Responsable financiero",
    description: "Control económico y financiero.",
    systemRole: true,
    permissions: [
      "dashboard.view",

      "accounting.view",
      "accounting.create",
      "accounting.edit",
      "accounting.export",

      "invoices.view",
      "invoices.create",
      "invoices.edit",
      "invoices.approve",
      "invoices.export",

      "expenses.view",
      "expenses.create",
      "expenses.edit",
      "expenses.approve",

      "income.view",
      "income.create",
      "income.edit",

      "treasury.view",
      "treasury.create",
      "treasury.edit",
      "treasury.export",

      "banking.view",

      "taxes.view",
      "taxes.create",
      "taxes.edit",
      "taxes.export",

      "reports.view",
      "reports.export",

      "documents.view",
    ],
  },

  technician: {
    label: "Técnico",
    description: "Acceso operativo y a expedientes autorizados.",
    systemRole: true,
    permissions: [
      "dashboard.view",
      "projects.view",
      "projects.create",
      "projects.edit",
      "commercial.view",
      "documents.view",
      "documents.create",
      "technicians.view",
      "inventory.view",
    ],
  },

  employee: {
    label: "Empleado",
    description: "Acceso limitado a herramientas de trabajo.",
    systemRole: true,
    permissions: [
      "dashboard.view",
      "projects.view",
      "documents.view",
      "customers.view",
    ],
  },

  viewer: {
    label: "Solo consulta",
    description: "Consulta de información autorizada.",
    systemRole: true,
    permissions: [
      "dashboard.view",
      "reports.view",
      "customers.view",
      "suppliers.view",
      "invoices.view",
      "expenses.view",
      "income.view",
      "projects.view",
      "documents.view",
    ],
  },
};

export const ROLES = Object.freeze(
  Object.fromEntries(
    Object.entries(ROLE_DEFINITIONS).map(
      ([key, definition]) => [
        key,
        {
          id: key,
          ...definition,
        },
      ]
    )
  )
);

/**
 * Obtiene permisos predeterminados de un rol.
 */
export function getRolePermissions(role) {
  return [
    ...(ROLE_DEFINITIONS[role]?.permissions ?? []),
  ];
}

/**
 * Comprueba que un rol existe.
 */
export function isValidRole(role) {
  return Object.prototype.hasOwnProperty.call(
    ROLE_DEFINITIONS,
    role
  );
}

/**
 * Comprueba que un permiso existe.
 */
export function isValidPermission(permission) {
  return Object.prototype.hasOwnProperty.call(
    PERMISSIONS,
    permission
  );
}

/**
 * Comprueba que una acción está disponible.
 */
export function isValidAction(action) {
  return Object.values(ACTIONS).includes(action);
}

/**
 * Construye un perfil de permisos.
 */
export function createPermissionProfile({
  userId,
  companyId,
  role = "viewer",
  permissions = [],
  deniedPermissions = [],
  enabled = true,
  assignedBy = null,
  expiresAt = null,
} = {}) {
  if (!userId || !companyId) {
    throw new Error(
      "El usuario y la empresa son obligatorios."
    );
  }

  if (!isValidRole(role)) {
    throw new Error("El rol indicado no existe.");
  }

  validatePermissionList(permissions);
  validatePermissionList(deniedPermissions);

  if (
    expiresAt &&
    Number.isNaN(Date.parse(expiresAt))
  ) {
    throw new Error("La fecha de expiración no es válida.");
  }

  return {
    id: `${companyId}_${userId}`,
    userId: String(userId),
    companyId: String(companyId),

    role,

    permissions: [...new Set(permissions)],
    deniedPermissions: [...new Set(deniedPermissions)],

    enabled: Boolean(enabled),

    assignedBy,

    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),

    expiresAt,
  };
}

/**
 * Valida una lista de permisos.
 */
function validatePermissionList(permissions) {
  if (!Array.isArray(permissions)) {
    throw new Error("La lista de permisos no es válida.");
  }

  for (const permission of permissions) {
    if (!isValidPermission(permission)) {
      throw new Error(
        `Permiso desconocido: ${permission}`
      );
    }
  }
}

/**
 * Comprueba si un perfil está activo.
 */
export function isProfileActive(profile) {
  if (!profile || profile.enabled !== true) {
    return false;
  }

  if (!profile.expiresAt) {
    return true;
  }

  return Date.parse(profile.expiresAt) > Date.now();
}

/**
 * Obtiene todos los permisos efectivos de un perfil.
 */
export function getEffectivePermissions(profile) {
  if (!isProfileActive(profile)) {
    return [];
  }

  const basePermissions = getRolePermissions(profile.role);

  const grants = Array.isArray(profile.permissions)
    ? profile.permissions
    : [];

  const denied = new Set(
    Array.isArray(profile.deniedPermissions)
      ? profile.deniedPermissions
      : []
  );

  const effective = new Set([
    ...basePermissions,
    ...grants,
  ]);

  for (const permission of denied) {
    effective.delete(permission);
  }

  return [...effective];
}

/**
 * Comprueba si un usuario tiene un permiso.
 *
 * La empresa debe coincidir siempre.
 */
export function hasPermission({
  profile,
  module,
  action,
  companyId,
} = {}) {
  if (!profile || !companyId) {
    return false;
  }

  if (
    String(profile.companyId) !== String(companyId)
  ) {
    return false;
  }

  if (!isProfileActive(profile)) {
    return false;
  }

  const permission = permissionKey(module, action);

  if (!isValidPermission(permission)) {
    return false;
  }

  const permissions = getEffectivePermissions(profile);

  return permissions.includes(permission);
}

/**
 * Comprueba varias acciones de forma conjunta.
 */
export function hasAnyPermission({
  profile,
  permissions = [],
  companyId,
} = {}) {
  return permissions.some(({ module, action }) =>
    hasPermission({
      profile,
      module,
      action,
      companyId,
    })
  );
}

/**
 * Comprueba que el usuario tiene todos los permisos.
 */
export function hasAllPermissions({
  profile,
  permissions = [],
  companyId,
} = {}) {
  return permissions.every(({ module, action }) =>
    hasPermission({
      profile,
      module,
      action,
      companyId,
    })
  );
}

/**
 * Comprueba acceso a una empresa.
 *
 * Nunca permite cambiar de empresa mediante
 * una simple modificación del perfil local.
 */
export function canAccessCompany({
  profile,
  companyId,
} = {}) {
  if (!profile || !companyId) {
    return false;
  }

  return (
    isProfileActive(profile) &&
    String(profile.companyId) === String(companyId)
  );
}

/**
 * Concede permisos adicionales.
 */
export function grantPermissions(profile, permissions = []) {
  if (!profile || !isValidRole(profile.role)) {
    throw new Error("Perfil no válido.");
  }

  validatePermissionList(permissions);

  return {
    ...profile,

    permissions: [
      ...new Set([
        ...(profile.permissions ?? []),
        ...permissions,
      ]),
    ],

    deniedPermissions: (
      profile.deniedPermissions ?? []
    ).filter(
      (permission) => !permissions.includes(permission)
    ),

    updatedAt: new Date().toISOString(),
  };
}

/**
 * Retira permisos.
 *
 * Las denegaciones prevalecen sobre los permisos del rol.
 */
export function revokePermissions(profile, permissions = []) {
  if (!profile || !isValidRole(profile.role)) {
    throw new Error("Perfil no válido.");
  }

  validatePermissionList(permissions);

  return {
    ...profile,

    permissions: (
      profile.permissions ?? []
    ).filter(
      (permission) => !permissions.includes(permission)
    ),

    deniedPermissions: [
      ...new Set([
        ...(profile.deniedPermissions ?? []),
        ...permissions,
      ]),
    ],

    updatedAt: new Date().toISOString(),
  };
}

/**
 * Cambia el rol de un usuario.
 */
export function changeUserRole(profile, newRole) {
  if (!profile) {
    throw new Error("El perfil no existe.");
  }

  if (!isValidRole(newRole)) {
    throw new Error("El nuevo rol no es válido.");
  }

  return {
    ...profile,
    role: newRole,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Activa o desactiva un perfil.
 */
export function setProfileEnabled(profile, enabled) {
  if (!profile) {
    throw new Error("El perfil no existe.");
  }

  return {
    ...profile,
    enabled: Boolean(enabled),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Catálogo de capacidades comerciales de SPECULA MASTER.
 *
 * Estas capacidades controlan la disponibilidad de módulos.
 * No sustituyen los permisos individuales.
 */
export const MASTER_CAPABILITIES = {
  BUSINESS_ACCOUNTING: "business.accounting",
  BUSINESS_INVOICING: "business.invoicing",
  BUSINESS_TREASURY: "business.treasury",
  BUSINESS_BANKING: "business.banking",
  BUSINESS_REPORTS: "business.reports",
  BUSINESS_PAYROLL: "business.payroll",
  BUSINESS_INVENTORY: "business.inventory",
  BUSINESS_AUTOMATIONS: "business.automations",
  BUSINESS_AI: "business.ai",
  BUSINESS_ADVANCED_AUDIT: "business.advanced_audit",
  BUSINESS_MULTI_USER: "business.multi_user",
  BUSINESS_EXPORTS: "business.exports",
  BUSINESS_BACKUPS: "business.backups",
  BUSINESS_INTEGRATIONS: "business.integrations",
};

/**
 * Relaciona módulos con capacidades comerciales.
 */
const MODULE_CAPABILITIES = {
  accounting: MASTER_CAPABILITIES.BUSINESS_ACCOUNTING,
  invoices: MASTER_CAPABILITIES.BUSINESS_INVOICING,
  treasury: MASTER_CAPABILITIES.BUSINESS_TREASURY,
  banking: MASTER_CAPABILITIES.BUSINESS_BANKING,
  reports: MASTER_CAPABILITIES.BUSINESS_REPORTS,
  payroll: MASTER_CAPABILITIES.BUSINESS_PAYROLL,
  inventory: MASTER_CAPABILITIES.BUSINESS_INVENTORY,
  automations: MASTER_CAPABILITIES.BUSINESS_AUTOMATIONS,
  specula_ai: MASTER_CAPABILITIES.BUSINESS_AI,
  audit: MASTER_CAPABILITIES.BUSINESS_ADVANCED_AUDIT,
  backups: MASTER_CAPABILITIES.BUSINESS_BACKUPS,
  integrations: MASTER_CAPABILITIES.BUSINESS_INTEGRATIONS,
};

/**
 * Comprueba si una empresa tiene contratada
 * o habilitada una capacidad desde MASTER.
 */
export function hasMasterCapability({
  companyCapabilities = [],
  capability,
} = {}) {
  if (!capability) return false;

  return companyCapabilities.includes(capability);
}

/**
 * Comprueba permisos individuales y disponibilidad
 * comercial del módulo.
 */
export function canUseModule({
  profile,
  module,
  action = ACTIONS.VIEW,
  companyId,
  companyCapabilities = [],
} = {}) {
  if (
    !hasPermission({
      profile,
      module,
      action,
      companyId,
    })
  ) {
    return false;
  }

  const requiredCapability = MODULE_CAPABILITIES[module];

  if (!requiredCapability) {
    return true;
  }

  return hasMasterCapability({
    companyCapabilities,
    capability: requiredCapability,
  });
}

/**
 * Devuelve los módulos disponibles para un usuario.
 */
export function getAvailableModules({
  profile,
  companyId,
  companyCapabilities = [],
} = {}) {
  return Object.values(MODULES).filter((module) =>
    canUseModule({
      profile,
      module,
      action: ACTIONS.VIEW,
      companyId,
      companyCapabilities,
    })
  );
}

/**
 * Valida una colección de perfiles.
 */
export function validatePermissionProfiles(profiles) {
  const errors = [];

  if (!Array.isArray(profiles)) {
    return {
      valid: false,
      errors: ["Los perfiles deben ser una lista."],
    };
  }

  const identifiers = new Set();

  for (const profile of profiles) {
    if (
      !profile ||
      !profile.userId ||
      !profile.companyId ||
      !isValidRole(profile.role)
    ) {
      errors.push("Existe un perfil con datos incorrectos.");
      continue;
    }

    const identifier =
      `${profile.companyId}_${profile.userId}`;

    if (identifiers.has(identifier)) {
      errors.push("Hay perfiles duplicados.");
    }

    identifiers.add(identifier);

    try {
      validatePermissionList(profile.permissions ?? []);
      validatePermissionList(profile.deniedPermissions ?? []);
    } catch (error) {
      errors.push(error.message);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Carga la configuración local de permisos.
 */
export function loadPermissionSettings({
  storage,
  storageKey = PERMISSION_STORAGE_KEY,
} = {}) {
  const target = storage ?? globalThis.localStorage;

  if (!target) {
    throw new Error("El almacenamiento no está disponible.");
  }

  const raw = target.getItem(storageKey);

  if (!raw) {
    return {
      application: APP_NAME,
      version: PERMISSION_VERSION,
      profiles: [],
      updatedAt: new Date().toISOString(),
    };
  }

  let settings;

  try {
    settings = JSON.parse(raw);
  } catch {
    throw new Error("La configuración de permisos está dañada.");
  }

  if (
    settings.application !== APP_NAME ||
    settings.version !== PERMISSION_VERSION
  ) {
    throw new Error(
      "La configuración de permisos no es compatible."
    );
  }

  const validation = validatePermissionProfiles(
    settings.profiles
  );

  if (!validation.valid) {
    throw new Error(
      `Configuración inválida: ${validation.errors.join(" ")}`
    );
  }

  return settings;
}

/**
 * Guarda la configuración local de permisos.
 */
export function savePermissionSettings(
  settings,
  {
    storage,
    storageKey = PERMISSION_STORAGE_KEY,
  } = {}
) {
  const target = storage ?? globalThis.localStorage;

  if (!target) {
    throw new Error("El almacenamiento no está disponible.");
  }

  const validation = validatePermissionProfiles(
    settings?.profiles
  );

  if (!validation.valid) {
    throw new Error(validation.errors.join(" "));
  }

  const result = {
    application: APP_NAME,
    version: PERMISSION_VERSION,
    profiles: settings.profiles,
    updatedAt: new Date().toISOString(),
  };

  target.setItem(storageKey, JSON.stringify(result));

  return result;
}

/**
 * Busca el perfil de un usuario en una empresa.
 */
export function getUserPermissionProfile({
  userId,
  companyId,
  storage,
} = {}) {
  if (!userId || !companyId) {
    return null;
  }

  const settings = loadPermissionSettings({ storage });

  return (
    settings.profiles.find(
      (profile) =>
        String(profile.userId) === String(userId) &&
        String(profile.companyId) === String(companyId)
    ) ?? null
  );
}

/**
 * Añade o actualiza un perfil local.
 */
export function upsertPermissionProfile(
  profile,
  {
    storage,
  } = {}
) {
  if (!profile?.userId || !profile?.companyId) {
    throw new Error("El perfil está incompleto.");
  }

  if (!isValidRole(profile.role)) {
    throw new Error("El rol no existe.");
  }

  validatePermissionList(profile.permissions ?? []);
  validatePermissionList(profile.deniedPermissions ?? []);

  const settings = loadPermissionSettings({ storage });

  const index = settings.profiles.findIndex(
    (item) =>
      String(item.userId) === String(profile.userId) &&
      String(item.companyId) === String(profile.companyId)
  );

  const updatedProfile = {
    ...profile,
    updatedAt: new Date().toISOString(),
  };

  if (index >= 0) {
    settings.profiles[index] = updatedProfile;
  } else {
    settings.profiles.push(updatedProfile);
  }

  savePermissionSettings(settings, { storage });

  return updatedProfile;
}

/**
 * Elimina un perfil local.
 */
export function deletePermissionProfile({
  userId,
  companyId,
  confirmed = false,
  storage,
} = {}) {
  if (!confirmed) {
    throw new Error("Debes confirmar la eliminación.");
  }

  const settings = loadPermissionSettings({ storage });

  const previousLength = settings.profiles.length;

  settings.profiles = settings.profiles.filter(
    (profile) =>
      !(
        String(profile.userId) === String(userId) &&
        String(profile.companyId) === String(companyId)
      )
  );

  savePermissionSettings(settings, { storage });

  return {
    success: true,
    deleted: previousLength - settings.profiles.length,
  };
}

/**
 * Exporta el catálogo de permisos.
 */
export function getPermissionCatalog() {
  return {
    modules: MODULES,
    actions: ACTIONS,
    permissions: PERMISSIONS,
    roles: ROLES,
    capabilities: MASTER_CAPABILITIES,
  };
}

/**
 * Configuración general.
 */
export const PERMISSION_CONFIG = {
  APP_NAME,
  PERMISSION_VERSION,
  PERMISSION_STORAGE_KEY,
};
