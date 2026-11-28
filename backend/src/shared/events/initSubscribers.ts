import { eventBus } from './index';
import { suscribirTurnos, turnoModule } from '../../modules/admision/turnos/turno.module';
import { suscribirGuardia, guardiaModule } from '../../modules/admision/guardia/guardia.module';
import {
  recursosCamasModule,
  suscribirRecursosCamas,
} from '../../modules/recursos-camas/recursos-camas.module';
import {
  suscribirEnfermeria,
  verificadorIngreso,
} from '../../modules/atencion-enfermeria/atencion-enfermeria.module';
import {
  historiaClinicaModule,
  suscribirHistoriaClinica,
} from '../../modules/historia-clinica/historiaClinica.module';
import { suscribirConsultorio } from '../../modules/consultorio/consultorio.module';

/**
 * Raíz de composición de las interacciones entre módulos. Cada módulo expone
 * qué eventos escucha; acá se conectan al bus (una sola vez, al arrancar). También es el
 * único lugar donde se conectan los puertos síncronos entre módulos que no pueden
 * importarse entre sí (dependencias circulares o inversas).
 */
export function initSubscribers(): void {
  // Admisión (consultorios, recepción y monitores de guardia)
  suscribirTurnos(eventBus);
  suscribirGuardia(eventBus);

  // Admisión → Consultorio (avisos al profesional) y ocupación de salas
  suscribirConsultorio(eventBus);

  // Admisión → Enfermería (ingreso) · Recursos → Enfermería (cama)
  suscribirEnfermeria(eventBus);

  // Enfermería → Recursos (insumos y limpieza de cama al alta)
  suscribirRecursosCamas(eventBus);

  // Enfermería / Admisión → Historia Clínica
  suscribirHistoriaClinica(eventBus);

  // Recursos pregunta a Enfermería si el paciente ya está ingresado antes de asignarle cama.
  recursosCamasModule.camaService.definirVerificadorIngreso(verificadorIngreso);

  // Historia Clínica pregunta a Turnos, Enfermería y Guardia si el profesional asiste al paciente
  // (relación asistencial) antes de mostrar o modificar su historia. Sin esto, nadie accede.
  historiaClinicaModule.accesoPaciente.definirRelaciones({
    tieneTurnoConPaciente: turnoModule.api.tieneTurnoConPaciente,
    tieneInternacionActiva: verificadorIngreso.tieneInternacionActiva,
    tieneIngresoGuardiaActivo: guardiaModule.api.tieneIngresoActivo,
  });
}
