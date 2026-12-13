import jwt from 'jsonwebtoken';
import { getSecurityJwtConfig } from './testEnv';
import type { UsuarioFakeCreado } from './securityStore';

export type TipoTokenInvalido =
  | 'otro_secreto'
  | 'alg_none'
  | 'expirado'
  | 'issuer_incorrecto'
  | 'audience_incorrecto'
  | 'sin_subject';

const base64url = (input: string) => Buffer.from(input).toString('base64url');

export function tokenValidoPara(usuario: Pick<UsuarioFakeCreado, 'id' | 'email' | 'tokenVersion'>): string {
  const { secret, issuer, audience, expiresIn } = getSecurityJwtConfig();
  return jwt.sign(
    {
      email: usuario.email,
      tokenVersion: usuario.tokenVersion,
    },
    secret,
    {
      algorithm: 'HS256',
      issuer,
      audience,
      subject: usuario.id,
      expiresIn: expiresIn as jwt.SignOptions['expiresIn'],
    },
  );
}

export function generarTokenInvalido(
  tipo: TipoTokenInvalido,
  usuario: Pick<UsuarioFakeCreado, 'id' | 'email' | 'tokenVersion'>,
): string {
  const { secret, issuer, audience } = getSecurityJwtConfig();

  switch (tipo) {
    case 'otro_secreto':
      return jwt.sign(
        { email: usuario.email, tokenVersion: usuario.tokenVersion },
        `${secret}_otro`,
        {
          algorithm: 'HS256',
          issuer,
          audience,
          subject: usuario.id,
          expiresIn: '1h',
        },
      );

    case 'alg_none': {
      const header = base64url(JSON.stringify({ alg: 'none', typ: 'JWT' }));
      const payload = base64url(
        JSON.stringify({
          sub: usuario.id,
          email: usuario.email,
          tokenVersion: usuario.tokenVersion,
          iss: issuer,
          aud: audience,
          exp: Math.floor(Date.now() / 1000) + 3600,
        }),
      );
      return `${header}.${payload}.`;
    }

    case 'expirado':
      return jwt.sign(
        { email: usuario.email, tokenVersion: usuario.tokenVersion },
        secret,
        {
          algorithm: 'HS256',
          issuer,
          audience,
          subject: usuario.id,
          expiresIn: -10,
        },
      );

    case 'issuer_incorrecto':
      return jwt.sign(
        { email: usuario.email, tokenVersion: usuario.tokenVersion },
        secret,
        {
          algorithm: 'HS256',
          issuer: 'issuer-incorrecto',
          audience,
          subject: usuario.id,
          expiresIn: '1h',
        },
      );

    case 'audience_incorrecto':
      return jwt.sign(
        { email: usuario.email, tokenVersion: usuario.tokenVersion },
        secret,
        {
          algorithm: 'HS256',
          issuer,
          audience: 'audience-incorrecta',
          subject: usuario.id,
          expiresIn: '1h',
        },
      );

    case 'sin_subject':
      return jwt.sign(
        { email: usuario.email, tokenVersion: usuario.tokenVersion },
        secret,
        {
          algorithm: 'HS256',
          issuer,
          audience,
          expiresIn: '1h',
        },
      );

    default:
      return jwt.sign({ email: usuario.email }, secret, { expiresIn: '1h' });
  }
}
