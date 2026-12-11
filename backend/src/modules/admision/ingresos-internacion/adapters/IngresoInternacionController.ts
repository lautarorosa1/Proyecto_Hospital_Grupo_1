import { Request, Response, NextFunction } from 'express';
import { IngresoInternacionService } from '../application/IngresoInternacionService';
import { usuarioAutenticado } from '../../../../shared/http/actor';

export class IngresoInternacionController {
  constructor(private readonly service: IngresoInternacionService) {}

  confirmar = async (req: Request, res: Response, next: NextFunction) => {
    try {
      // 202: el ingreso queda confirmado y Enfermería lo procesa de forma asíncrona.
      // El usuario que confirma es el autenticado: un usuarioId del body se pisa.
      const dto = { ...(req.body ?? {}), usuarioId: usuarioAutenticado(req) };
      res.status(202).json(await this.service.confirmarIngreso(dto));
    } catch (err) {
      next(err);
    }
  };
}
