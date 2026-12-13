// src/modules/pacientes/paciente.module.ts
import { AppDataSource } from '../../../data-source';
import { PacienteEntity } from './infrastructure/PacienteEntity';
import { PacienteRepository } from './infrastructure/PacienteRepository';
import { PacienteService } from './application/PacienteService';
import { PacienteController } from './adapters/PacienteController';
import { createPacienteRoutes } from './adapters/pacienteRoutes';

const pacienteRepository = new PacienteRepository(
  AppDataSource.getRepository(PacienteEntity),
);

const pacienteService = new PacienteService(pacienteRepository);
const pacienteController = new PacienteController(pacienteService);

/** Fachada pública de Pacientes para otros módulos (solo lectura). */
const api = {
  findById: (id: number) => pacienteRepository.findById(id),
};

export const pacienteModule = {
  api,
  controller: pacienteController,
  routes: createPacienteRoutes(pacienteController),
};