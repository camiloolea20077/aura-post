export interface MenuItem {
  label: string;
  icon: string;
  route?: string;
  roles?: string[];
}

export interface MenuGroups {
  label: string;
  icon: string;
  items: MenuItem[];
}

export interface SidebarMenuItem {
  label: string;
  icon: string;
  route?: string;
  badge?: string;
  highlight?: boolean;
  /**
   * Submódulo que protege la pantalla: "modulo.submodulo" (códigos de las
   * tablas modulos/submodulos). El ítem se ve si el perfil del usuario tiene VER.
   */
  codigo?: string;
  /** Solo para estos tipos de usuario (pantallas personales, p. ej. del vendedor). */
  tipos?: string[];
  /** Solo para el administrador de una firma contable (lo dice el back en sus permisos). */
  soloFirma?: boolean;
  /** Pantalla personal que todo usuario ve sin permiso de perfil (p. ej. Mis tareas). */
  libre?: boolean;
}

export interface SidebarSubgroup {
  label: string;
  icon?: string;
  items: SidebarMenuItem[];
}

export interface SidebarMenuGroup {
  label: string;
  icon: string;
  items: SidebarMenuItem[];
  /** Submódulos colapsables dentro del grupo (tercer nivel). */
  subgroups?: SidebarSubgroup[];
  roles?: string[];
  defaultOpen?: boolean;
  alwaysOpen?: boolean;
  /**
   * Si existe, el grupo se muestra como un enlace a esta pantalla (un "centro"
   * del módulo) en vez de desplegar sus ítems. Los ítems se quedan en la
   * configuración porque son los que pasan el filtro de permisos; el centro
   * los lee ya filtrados de `StateStore.menuGroups()`.
   */
  hubRoute?: string;
}
