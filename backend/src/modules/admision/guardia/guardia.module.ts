import { AppDataSource } from '../../../data-source';
import { eventBus } from '../../../shared/events';
import type { IEventBus } from '../../../shared/domain/events/IEventBus';
import { DomainEvents } from '../../../shared/domain/events/DomainEvents';
import { IngresoGuardiaEntity } from './infrastructure/IngresoGuardiaEntity';
import { IngresoGuardiaRepository } from './infrastructure/IngresoGuardiaRepository';
import { GuardiaNotificador } from './infrastructure/GuardiaNotificador';
import { GuardiaService } from './application/GuardiaService';
import { GuardiaController } from './adapters/GuardiaController';
import { AlertasGuardiaStream } from './adapters/AlertasGuardiaStream';
import { createGuardiaRoutes } from './adapters/guardiaRoutes';

// Colaboradores de otros submódulos: solo a través de su fachada pública (`api`)
import { pacienteModule } from '../pacientes/paciente.module';
import { profesionalModule } from '../profesionales/profesional.module';

const ingresoRepository = new IngresoGuardiaRepository(
  AppDataSource.getRepository(IngresoGuardiaEntity),
);
const guardiaNotificador = new GuardiaNotificador(eventBus);

// Los monitores de los médicos reciben la alerta por SSE (GET /guardia/alertas/stream).
const alertasStream = new AlertasGuardiaStream(eventBus);

/** Registro en consola de las alertas, igual que el resto de avisos de admisión. */
export function suscribirGuardia(bus: IEventBus): void {
  bus.subscribe(DomainEvents.ALERTA_RIESGO_VITAL, (e) => {
    console.log(
      `[Guardia] ALERTA RIESGO VITAL: ${e.pacienteNombre} (ingreso ${e.ingresoId}) - "${e.motivoConsulta}" -> médicos ${e.medicosDestinatarios.join(', ') || 'ninguno'}`,
    );
  });
  bus.subscribe(DomainEvents.SIGNOS_VITALES_ALERTA, (e) => {
    console.log(
      `[Guardia] ALERTA SIGNOS VITALES: paciente ${e.pacienteId} (internación ${e.internacionId}${e.sector ? `, sector ${e.sector}` : ''}) temperatura ${e.temperatura} °C`,
    );
  });
}

const guardiaService = new GuardiaService(
  ingresoRepository,
  pacienteModule.api,
  profesionalModule.api,
  guardiaNotificador,
);
const guardiaController = new GuardiaController(guardiaService);

/** Fachada pública de Guardia para otros módulos (solo lectura). */
const api = {
  /** ¿El paciente está en la guardia (en espera o en atención)? */
  tieneIngresoActivo: async (pacienteId: number): Promise<boolean> =>
    (await ingresoRepository.findActivoByPaciente(pacienteId)) !== null,
};

export const guardiaModule = {
  api,
  controller: guardiaController,
  routes: createGuardiaRoutes(guardiaController, alertasStream, profesionalModule.api),
};
