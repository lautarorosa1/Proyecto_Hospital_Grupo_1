import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { obtenerConfig } from '../../config/env';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  roles: string[];
  permisos: string[];
  tokenVersion?: number;
  /** Vencimiento del token (epoch en segundos), si el JWT lo trae. */
  exp?: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/** Rol con acceso total: pasa todas las guardas de rol y de permiso. */
export const ROL_ADMINISTRADOR = 'Administrador';

export function esAdministrador(user?: { roles?: string[] }): boolean {
  return Array.isArray(user?.roles) && user.roles.includes(ROL_ADMINISTRADOR);
}

export function authenticateJWT(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  if (req.user) return next();

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autenticación requerido' });
  }

  const token = authHeader.split(' ')[1];
  const { secret, issuer, audience } = obtenerConfig().jwt;

  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer,
      audience,
    }) as jwt.JwtPayload;
    req.user = {
      userId: decoded.sub as string,
      email: decoded.email,
      roles: [],
      permisos: [],
      tokenVersion: decoded.tokenVersion,
      exp: decoded.exp,
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
}

export function authorizeRoles(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Usuario no autenticado' });
    }

    // El Administrador accede a todo, aunque su rol no figure en la lista.
    if (esAdministrador(req.user)) return next();

    const hasRole = req.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasRole) {
      return res.status(403).json({
        error: 'Acceso denegado: no posee el rol requerido',
      });
    }

    return next();
  };
}

export function authorizePermission(requiredPermission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Usuario no autenticado' });
    }

    if (esAdministrador(req.user)) return next();

    const hasPermission = req.user.permisos.includes(requiredPermission);
    if (!hasPermission) {
      return res.status(403).json({
        error: 'Acceso denegado: no posee el permiso requerido',
      });
    }

    return next();
  };
}

