import { AppDataSource } from '../../../data-source';
import { TurnoEntity } from './infrastructure/TurnoEntity';
import { TurnoRepository } from './infrastructure/TurnoRepository';
import { TurnoNotificador } from './infrastructure/TurnoNotificador';
import { EsperaTurnoEntity } from './infrastructure/EsperaTurnoEntity';
import { ListaEsperaRepository } from './infrastructure/ListaEsperaRepository';
import { eventBus } from '../../../shared/events';
import type { IEventBus } from '../../../shared/domain/events/IEventBus';
import { DomainEvents } from '../../../shared/domain/events/DomainEvents';
import { SseChannel } from '../../../shared/infrastructure/sse/SseChannel';
import { TurnoService } from './application/TurnoService';
import { TurnoController } from './adapters/TurnoController';
import { createTurnoRoutes } from './adapters/turnoRoutes';

// Colaboradores de otros submódulos: solo a través de su fachada pública (`api`)
import { pacienteModule } from '../pacientes/paciente.module';
import { profesionalModule } from '../profesionales/profesional.module';
import { horarioModule } from '../horarios/horario.module';

const turnoRepository = new TurnoRepository(
  AppDataSource.getRepository(TurnoEntity),
);
const turnoNotificador = new TurnoNotificador(eventBus);
const listaEsperaRepository = new ListaEsperaRepository(
  AppDataSource.getRepository(EsperaTurnoEntity),
);

// Canal en tiempo real hacia recepción: avisa cuando un paciente de la lista de
// espera recibe un horario liberado (el recepcionista debe llamarlo/notificarlo).
const recepcionStream = new SseChannel();

const turnoService = new TurnoService(
  turnoRepository,
  profesionalModule.api,
  pacienteModule.api,
  horarioModule.api,
  turnoNotificador,
  listaEsperaRepository,
);
const turnoController = new TurnoController(turnoService);

/** Suscriptores de los eventos que publica el propio módulo (consultorio y recepción). */
export function suscribirTurnos(bus: IEventBus): void {
  // Hasta que exista el módulo de consultorio, el aviso solo se registra en consola.
  bus.subscribe(DomainEvents.TURNO_PACIENTE_EN_SALA_ESPERA, (e) => {
    console.log(
      `[Consultorio] Paciente ${e.pacienteId} en sala de espera (turno ${e.turnoId}, profesional ${e.profesionalId}, ${e.fecha} ${e.horaInicio})`,
    );
  });

  bus.subscribe(DomainEvents.TURNOS_REDUCIDOS, (e) => {
    for (const a of e.afectados) {
      console.log(
        `[Consultorio] Entreturno ${e.entreturnoId} (profesional ${e.profesionalId}, ${e.fecha} ${e.horaInicio}): turno ${a.turnoId} de ${a.duracionAnteriorMin} a ${a.duracionNuevaMin} min (inicio ${a.horaInicioAnterior} -> ${a.horaInicioNueva})`,
      );
    }
  });

  bus.subscribe(DomainEvents.LISTA_ESPERA_PROMOVIDA, (e) => {
    console.log(`[Recepción] ${e.mensaje}`);
    recepcionStream.difundir('lista_espera_promovida', e);
  });
}

/** Fachada pública de Turnos para otros módulos (solo lectura). */
const api = {
  // Agenda: lo que Consultorio necesita para mostrar y atender turnos
  getAll: (filtros?: { profesionalId?: number; fecha?: string }) => turnoService.getAll(filtros),
  getById: (id: number) => turnoService.getById(id),
  atender: (id: number) => turnoService.atender(id),
  /** ¿El profesional tiene (o tuvo) un turno vigente o atendido con el paciente? */
  tieneTurnoConPaciente: async (profesionalId: number, pacienteId: number): Promise<boolean> => {
    const turnos = await turnoRepository.findAll({ profesionalId, pacienteId });
    return turnos.some((t) =>
      ['programado', 'confirmado', 'en_sala_espera', 'atendido'].includes(t.estado),
    );
  },
};

export const turnoModule = {
  api,
  turnoService,
  controller: turnoController,
  routes: createTurnoRoutes(turnoController, recepcionStream, profesionalModule.api, {
    getById: (id) => turnoService.getById(id),
  }),
  recepcionStream,
};
