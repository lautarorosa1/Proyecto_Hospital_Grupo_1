import { getSecurityStore } from './securityStore';
import { setSecurityTestEnv } from './testEnv';

type AnyRepo = Record<string, any>;

type GenericRepoBehavior = {
  find?: (...args: any[]) => Promise<any>;
  findOne?: (...args: any[]) => Promise<any>;
  count?: (...args: any[]) => Promise<any>;
  query?: (...args: any[]) => Promise<any>;
  createQueryBuilder?: (...args: any[]) => any;
};

let patched = false;

const entityRepos = new Map<string, AnyRepo>();
const genericRepoBehaviors = new Map<string, GenericRepoBehavior>();

const NOT_IMPLEMENTED_PREFIX = 'método no implementado en el doble:';

export const SUPPORTED_FAKE_REPOSITORY_METHODS = {
  UsuarioEntity: ['create', 'save', 'findOne', 'find', 'increment', 'delete'],
  RolEntity: ['create', 'save', 'findOne', 'find', 'delete'],
  Generic: [
    'create',
    'save',
    'findOne',
    'find',
    'findBy',
    'update',
    'increment',
    'delete',
    'exist',
    'count',
    'query',
    'createQueryBuilder',
    'manager',
  ],
} as const;

function methodNotImplemented(methodName: string): never {
  throw new Error(`${NOT_IMPLEMENTED_PREFIX} ${methodName}`);
}

function wrapWithUnsupportedMethodGuard<T extends AnyRepo>(
  repoName: string,
  repo: T,
): T {
  return new Proxy(repo, {
    get(target, prop, receiver) {
      if (typeof prop === 'symbol') {
        return Reflect.get(target, prop, receiver);
      }

      if (prop === 'then') {
        return undefined;
      }

      if (Reflect.has(target, prop)) {
        return Reflect.get(target, prop, receiver);
      }

      return () => methodNotImplemented(`${repoName}.${String(prop)}`);
    },
  });
}

export function configureGenericRepoBehavior(
  repoName: string,
  behavior: GenericRepoBehavior,
): void {
  const prev = genericRepoBehaviors.get(repoName) ?? {};
  genericRepoBehaviors.set(repoName, { ...prev, ...behavior });
}

export function resetPersistenceDoublesConfig(): void {
  genericRepoBehaviors.clear();
  entityRepos.clear();
}

const cloneRole = (rol: any) => ({
  id: rol.id,
  nombre: rol.nombre,
  descripcion: rol.descripcion,
  permisos: Array.isArray(rol.permisos) ? rol.permisos.map((p: any) => ({ ...p })) : [],
});

const cloneUser = (u: any) => ({
  id: u.id,
  nombre: u.nombre,
  apellido: u.apellido,
  email: u.email,
  password_hash: u.password_hash,
  activo: u.activo,
  token_version: u.token_version,
  fecha_creacion: u.fecha_creacion,
  roles: Array.isArray(u.roles) ? u.roles.map(cloneRole) : [],
});

function crearRepoUsuarios(): AnyRepo {
  const store = getSecurityStore();

  return {
    create: (data: any) => ({
      id: data.id,
      nombre: data.nombre,
      apellido: data.apellido,
      email: data.email,
      password_hash: data.password_hash,
      activo: data.activo ?? true,
      token_version: data.token_version ?? 0,
      fecha_creacion: data.fecha_creacion ?? new Date(),
      roles: Array.isArray(data.roles) ? data.roles : [],
    }),

    save: async (entity: any) => {
      const id = entity.id ?? `user-${store.userSeq + 1}`;
      if (!entity.id) store.userSeq += 1;
      const safe = cloneUser({ ...entity, id });
      store.usuarios.set(id, safe);
      return cloneUser(safe);
    },

    findOne: async (options: any) => {
      const where = options?.where ?? {};
      const users = Array.from(store.usuarios.values());
      const found = users.find((u) => {
        if (where.id !== undefined) return u.id === where.id;
        if (where.email !== undefined) return u.email === String(where.email).toLowerCase();
        return false;
      });
      return found ? cloneUser(found) : null;
    },

    find: async (options?: any) => {
      const users = Array.from(store.usuarios.values()).map(cloneUser);
      if (options?.order?.fecha_creacion === 'DESC') {
        users.sort((a, b) => b.fecha_creacion.getTime() - a.fecha_creacion.getTime());
      }
      return users;
    },

    increment: async (criteria: any, field: string, value: number) => {
      if (!criteria?.id) return;
      const user = store.usuarios.get(criteria.id);
      if (!user) return;
      if (field === 'token_version') {
        user.token_version += value;
      }
      store.usuarios.set(user.id, user);
    },

    delete: async (criteria: any) => {
      const id = typeof criteria === 'string' ? criteria : criteria?.id;
      if (!id) return { affected: 0 };
      const existed = store.usuarios.delete(id);
      return { affected: existed ? 1 : 0 };
    },
  };
}

function crearRepoRoles(): AnyRepo {
  const store = getSecurityStore();

  return {
    create: (data: any) => ({
      id: data.id,
      nombre: data.nombre,
      descripcion: data.descripcion,
      permisos: Array.isArray(data.permisos) ? data.permisos : [],
    }),

    save: async (entity: any) => {
      const id = entity.id ?? store.roleSeq + 1;
      if (!entity.id) store.roleSeq += 1;
      const safe = cloneRole({ ...entity, id });
      store.roles.set(id, safe);
      return cloneRole(safe);
    },

    findOne: async (options: any) => {
      const where = options?.where ?? {};
      for (const role of store.roles.values()) {
        if (where.id !== undefined && role.id === where.id) return cloneRole(role);
        if (where.nombre !== undefined && role.nombre === where.nombre) return cloneRole(role);
      }
      return null;
    },

    find: async (options?: any) => {
      const roles = Array.from(store.roles.values()).map(cloneRole);
      if (options?.order?.id === 'ASC') roles.sort((a, b) => a.id - b.id);
      return roles;
    },

    delete: async (id: number) => {
      const existed = store.roles.delete(id);
      return { affected: existed ? 1 : 0 };
    },
  };
}

function createGenericRepo(name: string): AnyRepo {
  return {
    create: (data: any) => ({ ...data }),
    save: async (entity: any) => entity,
    findOne: async (...args: any[]) => {
      const behavior = genericRepoBehaviors.get(name);
      if (behavior?.findOne) {
        return behavior.findOne(...args);
      }
      return null;
    },
    find: async (...args: any[]) => {
      const behavior = genericRepoBehaviors.get(name);
      if (behavior?.find) {
        return behavior.find(...args);
      }
      return [];
    },
    findBy: async () => [],
    update: async () => ({ affected: 0 }),
    increment: async () => undefined,
    delete: async () => ({ affected: 0 }),
    exist: async () => false,
    count: async (...args: any[]) => {
      const behavior = genericRepoBehaviors.get(name);
      if (behavior?.count) {
        return behavior.count(...args);
      }
      return 0;
    },
    query: async (...args: any[]) => {
      const behavior = genericRepoBehaviors.get(name);
      if (behavior?.query) {
        return behavior.query(...args);
      }
      return methodNotImplemented(`${name}.query`);
    },
    createQueryBuilder: (...args: any[]) => {
      const behavior = genericRepoBehaviors.get(name);
      if (behavior?.createQueryBuilder) {
        return behavior.createQueryBuilder(...args);
      }
      return methodNotImplemented(`${name}.createQueryBuilder`);
    },
    manager: {
      transaction: async (fn: (manager: any) => Promise<any>) =>
        fn({
          getRepository: (entity: unknown) => {
            const txEntityName =
              typeof entity === 'function'
                ? entity.name
                : typeof (entity as { name?: string })?.name === 'string'
                  ? String((entity as { name: string }).name)
                  : `${name}.tx.UnknownEntity`;

            return wrapWithUnsupportedMethodGuard(
              `${name}.tx.${txEntityName}`,
              createGenericRepo(`${name}.tx.${txEntityName}`),
            );
          },
          query: async (...args: any[]) => {
            const behavior = genericRepoBehaviors.get(`${name}.tx.manager`);
            if (behavior?.query) {
              return behavior.query(...args);
            }
            return methodNotImplemented(`${name}.tx.manager.query`);
          },
        }),
    },
  };
}

function repoForEntity(entityName: string): AnyRepo {
  if (!entityRepos.has(entityName)) {
    if (entityName === 'UsuarioEntity') {
      entityRepos.set(
        entityName,
        wrapWithUnsupportedMethodGuard(entityName, crearRepoUsuarios()),
      );
    } else if (entityName === 'RolEntity') {
      entityRepos.set(
        entityName,
        wrapWithUnsupportedMethodGuard(entityName, crearRepoRoles()),
      );
    } else {
      entityRepos.set(
        entityName,
        wrapWithUnsupportedMethodGuard(entityName, createGenericRepo(entityName)),
      );
    }
  }

  return entityRepos.get(entityName)!;
}

export async function installPersistenceDoubles(): Promise<void> {
  setSecurityTestEnv();

  const { AppDataSource } = await import('../../src/data-source');

  if (patched) return;

  AppDataSource.getRepository = ((entity: unknown) => {
    const entityName =
      typeof entity === 'function'
        ? entity.name
        : typeof (entity as { name?: string })?.name === 'string'
          ? String((entity as { name: string }).name)
          : 'UnknownEntity';

    return repoForEntity(entityName) as any;
  }) as typeof AppDataSource.getRepository;

  patched = true;
}
