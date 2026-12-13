import { ForbiddenError } from '../../../shared/errors';

/**
 * Relaciones asistenciales que habilitan a un profesional a ver/modificar la
 * historia clínica de un paciente. Cada una se resuelve contra el módulo dueño
 * del dato (turnos, internaciones, guardia) desde la composición del módulo.
 */
export interface RelacionesAsistenciales {
  /** El profesional tiene (o tuvo) un turno vigente o atendido con el paciente. */
  tieneTurnoConPaciente(profesionalId: number, pacienteId: number): Promise<boolean>;
  /** El paciente está internado: lo asiste el equipo del piso. */
  tieneInternacionActiva(pacienteId: number): Promise<boolean>;
  /** El paciente está en la guardia (en espera o en atención). */
  tieneIngresoGuardiaActivo(pacienteId: number): Promise<boolean>;
}

export class AccesoPacienteService {
  private relaciones?: RelacionesAsistenciales;

  /**
   * Las relaciones las proveen otros módulos (turnos, enfermería, guardia). Historia Clínica
   * no los importa: la raíz de composición (shared/events/initSubscribers.ts) las inyecta
   * al arrancar. Mientras no estén definidas, nadie accede (falla cerrado).
   */
  definirRelaciones(relaciones: RelacionesAsistenciales): void {
    this.relaciones = relaciones;
  }

  /** ¿El profesional (derivado del token) tiene relación asistencial con el paciente? */
  async puedeAcceder(profesionalId: number, pacienteId: number): Promise<boolean> {
    if (!Number.isSafeInteger(profesionalId) || profesionalId <= 0) return false;
    if (!Number.isSafeInteger(pacienteId) || pacienteId <= 0) return false;

    const relaciones = this.relaciones;
    if (!relaciones) return false;

    if (await relaciones.tieneTurnoConPaciente(profesionalId, pacienteId)) return true;
    if (await relaciones.tieneInternacionActiva(pacienteId)) return true;
    return relaciones.tieneIngresoGuardiaActivo(pacienteId);
  }

  async exigirAcceso(profesionalId: number, pacienteId: number): Promise<void> {
    if (!(await this.puedeAcceder(profesionalId, pacienteId))) {
      throw new ForbiddenError('No tenés acceso a la historia clínica de este paciente');
    }
  }
}
