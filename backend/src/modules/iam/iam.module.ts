import { AppDataSource } from '../../data-source';
import { UsuarioEntity } from './infrastructure/UsuarioEntity';
import { RolEntity } from './infrastructure/RolEntity';
import { UsuarioRepository } from './infrastructure/UsuarioRepository';
import { AuthService } from './application/AuthService';
import { AuthController } from './adapters/AuthController';
import { createAuthRoutes } from './adapters/authRoutes';
import { verificarSesion } from './adapters/middlewares/authMiddleware';
import { autorizarPorMatriz } from './adapters/middlewares/matrizPermisos';

const usuarioRepository = new UsuarioRepository(
  AppDataSource.getRepository(UsuarioEntity),
  AppDataSource.getRepository(RolEntity),
);

const authService = new AuthService(usuarioRepository);
const authController = new AuthController(authService);

/** Fachada de solo lectura para otros módulos (Profesionales vincula usuarios por id o email). */
const directorioUsuarios = {
  findById: async (id: string) => {
    const usuario = await usuarioRepository.findById(id);
    return usuario ? { id: usuario.id } : null;
  },
  findByEmail: async (email: string) => {
    const usuario = await usuarioRepository.findByEmail(email);
    return usuario ? { id: usuario.id } : null;
  },
};

export const iamModule = {
  directorioUsuarios,
  service: authService,
  controller: authController,
  routes: createAuthRoutes(authController),
  verificarSesion: verificarSesion(authService),
  autorizarPorMatriz,
};

