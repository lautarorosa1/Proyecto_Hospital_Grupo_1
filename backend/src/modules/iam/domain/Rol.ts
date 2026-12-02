export type NombreRol =
  | 'Administrador'
  | 'Médico'
  | 'Enfermero'
  | 'Recepcionista'
  | 'Paciente'
  | 'Administrativo'
  | 'Maestranza';

export const ROLES_VALIDOS: NombreRol[] = [
  'Administrador',
  'Médico',
  'Enfermero',
  'Recepcionista',
  'Paciente',
  'Administrativo',
  'Maestranza',
];

export interface Permiso {
  id: number;
  nombre: string;
  descripcion: string;
}

export interface Rol {
  id: number;
  nombre: NombreRol | string;
  descripcion?: string;
  permisos: Permiso[];
  cantidadUsuarios?: number;
}

export interface Usuario {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  passwordHash: string;
  activo: boolean;
  tokenVersion: number;
  fechaCreacion: Date;
  roles: Rol[];
}
