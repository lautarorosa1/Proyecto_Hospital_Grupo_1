import { AppDataSource } from '../../../data-source';
import { HorarioProfesionalEntity } from './infrastructure/HorarioProfesionalEntity';
import { HorarioRepository } from './infrastructure/HorarioRepository';
import { HorarioService } from './application/HorarioService';
import { HorarioController } from './adapters/HorarioController';
import { createHorarioRoutes } from './adapters/horarioRoutes';

import { profesionalModule } from '../profesionales/profesional.module';

const horarioRepository = new HorarioRepository(
  AppDataSource.getRepository(HorarioProfesionalEntity),
);
const horarioService = new HorarioService(horarioRepository, profesionalModule.api);
const horarioController = new HorarioController(horarioService);

/** Fachada pública de Horarios para otros módulos (solo lectura). */
const api = {
  findByProfesional: (profesionalId: number) => horarioRepository.findByProfesional(profesionalId),
  findByProfesionalYDia: (profesionalId: number, diaSemana: number) =>
    horarioRepository.findByProfesionalYDia(profesionalId, diaSemana),
};

export const horarioModule = {
  api,
  controller: horarioController,
  routes: createHorarioRoutes(horarioController),
};
