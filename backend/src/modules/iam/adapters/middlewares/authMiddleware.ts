import { NextFunction, Request, Response } from 'express';
import { IAuthService } from '../../application/IAuthService';
import { permisosDeRoles } from './matrizPermisos';

// El middleware de autenticación es compartido: vive en shared/http/auth.ts.
export * from '../../../../shared/http/auth';

export function verificarSesion(authService: IAuthService) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const user = req.user!;
      const { roles, permisos } = await authService.validarSesion(
        user.userId,
        user.tokenVersion,
      );
      req.user = {
        ...user,
        roles,
        permisos: [...permisos, ...permisosDeRoles(roles)],
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
