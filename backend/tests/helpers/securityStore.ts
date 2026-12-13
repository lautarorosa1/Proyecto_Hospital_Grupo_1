import bcrypt from 'bcryptjs';

export interface FakePermisoEntity {
  id: number;
  nombre: string;
  descripcion: string;
}

export interface FakeRolEntity {
  id: number;
  nombre: string;
  descripcion?: string;
  permisos: FakePermisoEntity[];
}

export interface FakeUsuarioEntity {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  password_hash: string;
  activo: boolean;
  token_version: number;
  fecha_creacion: Date;
  roles: FakeRolEntity[];
}

export interface CrearUsuarioFakeInput {
  id?: string;
  nombre?: string;
  apellido?: string;
  email?: string;
  roles?: string[];
  activo?: boolean;
  tokenVersion?: number;
  password?: string;
}

export interface UsuarioFakeCreado {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  activo: boolean;
  tokenVersion: number;
  roles: string[];
  password: string;
}

interface SecurityMemoryStore {
  usuarios: Map<string, FakeUsuarioEntity>;
  roles: Map<number, FakeRolEntity>;
  userSeq: number;
  roleSeq: number;
}

const store: SecurityMemoryStore = {
  usuarios: new Map<string, FakeUsuarioEntity>(),
  roles: new Map<number, FakeRolEntity>(),
  userSeq: 0,
  roleSeq: 0,
};

function nextUserId() {
  store.userSeq += 1;
  return `user-${store.userSeq}`;
}

function nextRoleId() {
  store.roleSeq += 1;
  return store.roleSeq;
}

export function resetSecurityStore(): void {
  store.usuarios.clear();
  store.roles.clear();
  store.userSeq = 0;
  store.roleSeq = 0;
}

export function ensureRol(nombre: string): FakeRolEntity {
  for (const rol of store.roles.values()) {
    if (rol.nombre === nombre) return rol;
  }
  const nuevo: FakeRolEntity = {
    id: nextRoleId(),
    nombre,
    descripcion: nombre,
    permisos: [],
  };
  store.roles.set(nuevo.id, nuevo);
  return nuevo;
}

export function crearUsuarioFake(input: CrearUsuarioFakeInput = {}): UsuarioFakeCreado {
  const id = input.id ?? nextUserId();
  const nombre = input.nombre ?? 'Usuario';
  const apellido = input.apellido ?? 'Prueba';
  const email = (input.email ?? `${id}@hospital.test`).toLowerCase();
  const activo = input.activo ?? true;
  const tokenVersion = input.tokenVersion ?? 0;
  const password = input.password ?? 'PasswordValida123';
  const rolesNombres = input.roles ?? [];
  const roles = rolesNombres.map((r) => ensureRol(r));

  const usuario: FakeUsuarioEntity = {
    id,
    nombre,
    apellido,
    email,
    password_hash: bcrypt.hashSync(password, 10),
    activo,
    token_version: tokenVersion,
    fecha_creacion: new Date(),
    roles,
  };

  store.usuarios.set(usuario.id, usuario);

  return {
    id: usuario.id,
    nombre: usuario.nombre,
    apellido: usuario.apellido,
    email: usuario.email,
    activo: usuario.activo,
    tokenVersion: usuario.token_version,
    roles: roles.map((r) => r.nombre),
    password,
  };
}

export function getSecurityStore() {
  return store;
}
