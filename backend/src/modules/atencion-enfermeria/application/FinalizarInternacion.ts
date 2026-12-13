import type { Internacion } from '../domain/Internaciones';
import type { IInternacionRepository } from '../domain/InternacionRepository';
import type { IEventosEnfermeria } from '../domain/IEventosEnfermeria';

export class FinalizarInternacion {
  constructor(
    private readonly repositorio: IInternacionRepository,
    private readonly eventos?: IEventosEnfermeria
  ) {}

  /** `usuarioId`: usuario autenticado que da el alta (viene de req.user, no del cliente). */
  async ejecutar(id: number, usuarioId?: string): Promise<Internacion> {
    const internacion = await this.repositorio.findById(id);

    if (!internacion) {
      throw new Error('No se encontró la internación.');
    }

    if (internacion.estado === 'FINALIZADA') {
      throw new Error('La internación ya está finalizada.');
    }

    const fechaEgreso = new Date().toISOString().split('T')[0];

    const internacionActualizada = await this.repositorio.update(id, {
      estado: 'FINALIZADA',
      fechaEgreso,
    });

    if (!internacionActualizada) {
      throw new Error('No se pudo finalizar la internación.');
    }

    // Alta médica: Recursos y Camas pasa la cama a "En limpieza" y la bloquea.
    this.eventos?.pacienteDadoDeAlta({
      pacienteId: internacionActualizada.pacienteId,
      internacionId: internacionActualizada.id,
      camaId: internacionActualizada.camaId ?? internacion.camaId,
      usuarioId,
      timestamp: new Date(),
    });

    return internacionActualizada;
  }
}
