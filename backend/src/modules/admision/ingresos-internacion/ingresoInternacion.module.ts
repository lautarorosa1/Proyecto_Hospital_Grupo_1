import { eventBus } from '../../../shared/events';
import { pacienteModule } from '../pacientes/paciente.module';
import { IngresoInternacionService } from './application/IngresoInternacionService';
import { IngresoInternacionController } from './adapters/IngresoInternacionController';
import { createIngresoInternacionRoutes } from './adapters/ingresoInternacionRoutes';

const service = new IngresoInternacionService(pacienteModule.api, eventBus);
const controller = new IngresoInternacionController(service);

export const ingresoInternacionModule = {
  service,
  controller,
  routes: createIngresoInternacionRoutes(controller),
};
