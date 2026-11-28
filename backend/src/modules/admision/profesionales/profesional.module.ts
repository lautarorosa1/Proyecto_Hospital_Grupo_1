import { AppDataSource } from '../../../data-source';
import { ProfesionalEntity } from './infrastructure/ProfesionalEntity';
import { ProfesionalRepository } from './infrastructure/ProfesionalRepository';
import { ProfesionalService } from './application/ProfesionalService';
import { ProfesionalController } from './adapters/ProfesionalController';
import { createProfesionalRoutes } from './adapters/profesionalRoutes';
import type { IUsuarioDirectorio } from './domain/IUsuarioDirectorio';
import { iamModule } from '../../iam/iam.module';

const profesionalRepository = new ProfesionalRepository(
  AppDataSource.getRepository(ProfesionalEntity),
);

// Puerto hacia IAM: valida el usuario elegido y vincula por email al crear (fachada de IAM).
const usuarioDirectorio: IUsuarioDirectorio = iamModule.directorioUsuarios;

const profesionalService = new ProfesionalService(profesionalRepository, usuarioDirectorio);
const profesionalController = new ProfesionalController(profesionalService);

/**
 * Fachada pública de Profesionales para otros módulos: solo lectura y solo lo necesario.
 * Los demás módulos NO importan el repositorio ni la entidad.
 */
const api = {
  findById: (id: number) => profesionalRepository.findById(id),
  findAll: (filtros?: { tipoProfesional?: string; estado?: string }) =>
    profesionalRepository.findAll(filtros as Parameters<typeof profesionalRepository.findAll>[0]),
  findByUsuarioId: (usuarioId: string) => profesionalRepository.findByUsuarioId(usuarioId),
};

export const profesionalModule = {
  api,
  controller: profesionalController,
  routes: createProfesionalRoutes(profesionalController),
};
