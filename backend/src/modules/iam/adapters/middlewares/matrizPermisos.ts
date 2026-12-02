import { NextFunction, Request, Response } from 'express';
import { authorizeRoles } from '../../../../shared/http/auth';
import { NombreRol } from '../../domain/Rol';

interface PermisoRecurso {
  recurso: string;
  lectura: NombreRol[];
  escritura: NombreRol[];
}

export const MATRIZ_PERMISOS: PermisoRecurso[] = [
  {
    recurso: '/pacientes',
    lectura: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo'],
    escritura: ['Recepcionista', 'Administrativo'],
  },
  {
    recurso: '/profesionales',
    lectura: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo'],
    escritura: ['Administrativo'],
  },
  {
    recurso: '/turnos',
    lectura: ['Médico', 'Recepcionista', 'Administrativo'],
    escritura: ['Médico', 'Recepcionista', 'Administrativo'],
  },
  {
    recurso: '/guardia',
    lectura: ['Médico', 'Enfermero', 'Recepcionista'],
    escritura: ['Enfermero'],
  },
  {
    recurso: '/ingresos-internacion',
    lectura: [],
    escritura: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo'],
  },
  {
    recurso: '/alergias',
    lectura: ['Médico', 'Enfermero'],
    escritura: ['Médico', 'Enfermero'],
  },
  {
    recurso: '/antecedentes-familiares',
    lectura: ['Médico', 'Enfermero'],
    escritura: ['Médico', 'Enfermero'],
  },
  {
    recurso: '/evoluciones-medicas',
    lectura: ['Médico', 'Enfermero'],
    escritura: ['Médico', 'Enfermero'],
  },
  {
    recurso: '/estudios-medicos',
    lectura: ['Médico', 'Enfermero'],
    escritura: ['Médico', 'Enfermero'],
  },
  {
    recurso: '/historia-clinica',
    lectura: ['Médico', 'Enfermero'],
    escritura: [],
  },
  {
    recurso: '/atencion-enfermeria',
    lectura: ['Médico', 'Enfermero'],
    escritura: ['Médico', 'Enfermero'],
  },
  {
    recurso: '/consultorio',
    lectura: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo', 'Maestranza'],
    escritura: ['Médico', 'Enfermero'],
  },
  {
    recurso: '/camas',
    lectura: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo', 'Maestranza'],
    escritura: ['Médico', 'Enfermero', 'Administrativo', 'Maestranza'],
  },
  {
    recurso: '/habitaciones',
    lectura: ['Médico', 'Enfermero', 'Recepcionista', 'Administrativo', 'Maestranza'],
    escritura: ['Administrativo'],
  },
  {
    recurso: '/insumos',
    lectura: ['Médico', 'Enfermero', 'Administrativo'],
    escritura: ['Enfermero', 'Administrativo'],
  },
  {
    recurso: '/api/facturacion',
    lectura: ['Administrativo'],
    escritura: ['Administrativo'],
  },
];

export function autorizarPorMatriz(req: Request, res: Response, next: NextFunction) {
  const permiso = MATRIZ_PERMISOS.find(
    (p) => req.path === p.recurso || req.path.startsWith(`${p.recurso}/`),
  );
  const roles = req.method === 'GET' ? permiso?.lectura : permiso?.escritura;

  return authorizeRoles(...(roles ?? []))(req, res, next);
}
