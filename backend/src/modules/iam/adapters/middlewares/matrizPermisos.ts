import { NextFunction, Request, Response } from 'express';
import { authorizePermission } from '../../../../shared/http/auth';
import { NombreRol } from '../../domain/Rol';

type Operacion = 'leer' | 'crear' | 'modificar' | 'eliminar';

interface PermisosRecurso {
  leer: NombreRol[];
  crear: NombreRol[];
  modificar: NombreRol[];
  eliminar: NombreRol[];
  acciones?: Record<string, NombreRol[]>;
}

const OPERACION_POR_METODO: Record<string, Operacion> = {
  GET: 'leer',
  POST: 'crear',
  PUT: 'modificar',
  PATCH: 'modificar',
  DELETE: 'eliminar',
};

export const MATRIZ_PERMISOS: Record<string, PermisosRecurso> = {
  pacientes: {
    leer: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo'],
    crear: ['Recepcionista', 'Administrativo'],
    modificar: ['Recepcionista', 'Administrativo'],
    eliminar: ['Recepcionista', 'Administrativo'],
  },
  profesionales: {
    leer: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo'],
    crear: ['Administrativo'],
    modificar: ['Administrativo'],
    eliminar: ['Administrativo'],
  },
  turnos: {
    leer: ['Médico', 'Recepcionista', 'Administrativo'],
    crear: ['Recepcionista', 'Administrativo'],
    modificar: [],
    eliminar: [],
    acciones: {
      atender: ['Médico'],
      cancelar: ['Recepcionista', 'Administrativo'],
    },
  },
  guardia: {
    leer: ['Médico', 'Enfermero', 'Recepcionista'],
    crear: ['Enfermero'],
    modificar: [],
    eliminar: [],
  },
  'ingresos-internacion': {
    leer: [],
    crear: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo'],
    modificar: [],
    eliminar: [],
  },
  alergias: {
    leer: ['Médico', 'Enfermero'],
    crear: ['Médico', 'Enfermero'],
    modificar: ['Médico', 'Enfermero'],
    eliminar: ['Médico', 'Enfermero'],
  },
  'antecedentes-familiares': {
    leer: ['Médico', 'Enfermero'],
    crear: ['Médico', 'Enfermero'],
    modificar: ['Médico', 'Enfermero'],
    eliminar: ['Médico', 'Enfermero'],
  },
  'evoluciones-medicas': {
    leer: ['Médico', 'Enfermero'],
    crear: ['Médico', 'Enfermero'],
    modificar: ['Médico', 'Enfermero'],
    eliminar: ['Médico', 'Enfermero'],
  },
  'estudios-medicos': {
    leer: ['Médico', 'Enfermero'],
    crear: ['Médico', 'Enfermero'],
    modificar: ['Médico', 'Enfermero'],
    eliminar: ['Médico', 'Enfermero'],
  },
  'historia-clinica': {
    leer: ['Médico', 'Enfermero'],
    crear: [],
    modificar: [],
    eliminar: [],
  },
  'atencion-enfermeria': {
    leer: ['Médico', 'Enfermero'],
    crear: ['Médico', 'Enfermero'],
    modificar: ['Médico', 'Enfermero'],
    eliminar: ['Médico', 'Enfermero'],
  },
  consultorio: {
    leer: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo', 'Maestranza'],
    crear: ['Médico', 'Enfermero'],
    modificar: [],
    eliminar: [],
  },
  camas: {
    leer: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo', 'Maestranza'],
    crear: ['Administrativo'],
    modificar: ['Enfermero', 'Administrativo', 'Maestranza'],
    eliminar: [],
    acciones: {
      asignaciones: ['Médico', 'Enfermero'],
      limpieza: [],
    },
  },
  habitaciones: {
    leer: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo', 'Maestranza'],
    crear: ['Administrativo'],
    modificar: ['Administrativo'],
    eliminar: ['Administrativo'],
  },
  insumos: {
    leer: ['Médico', 'Enfermero', 'Administrativo'],
    crear: ['Enfermero', 'Administrativo'],
    modificar: ['Enfermero', 'Administrativo'],
    eliminar: ['Enfermero', 'Administrativo'],
  },
  facturacion: {
    leer: ['Administrativo'],
    crear: ['Administrativo'],
    modificar: ['Administrativo'],
    eliminar: ['Administrativo'],
    acciones: {
      liquidar: ['Administrativo'],
    },
  },
};

export function permisosDeRoles(roles: string[]): string[] {
  const permisos: string[] = [];

  for (const [recurso, p] of Object.entries(MATRIZ_PERMISOS)) {
    const operaciones = {
      leer: p.leer,
      crear: p.crear,
      modificar: p.modificar,
      eliminar: p.eliminar,
      ...p.acciones,
    };

    for (const [operacion, rolesPermitidos] of Object.entries(operaciones)) {
      if (rolesPermitidos.some((rol) => roles.includes(rol))) {
        permisos.push(`${recurso}:${operacion}`);
      }
    }
  }

  return permisos;
}

export function permisoRequerido(metodo: string, ruta: string): string {
  const partes = ruta.toLowerCase().split('/').filter(Boolean);
  const recurso = partes[0] ?? '';
  const ultimaParte = partes[partes.length - 1] ?? '';
  const acciones = MATRIZ_PERMISOS[recurso]?.acciones ?? {};

  if (Object.keys(acciones).includes(ultimaParte)) {
    return `${recurso}:${ultimaParte}`;
  }
  return `${recurso}:${OPERACION_POR_METODO[metodo]}`;
}

export function autorizarPorMatriz(req: Request, res: Response, next: NextFunction) {
  return authorizePermission(permisoRequerido(req.method, req.path))(req, res, next);
}
