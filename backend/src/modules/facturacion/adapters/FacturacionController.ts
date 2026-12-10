import { Request, Response, NextFunction } from 'express';
import { BadRequestError } from '../../../shared/errors';
import { FacturacionService } from '../application/FacturacionService';
import { CalculadorFacturacionService } from '../application/CalculadorFacturacionService';

export class FacturacionController {
  constructor(
    private readonly service: FacturacionService,
    private readonly calculador: CalculadorFacturacionService,
  ) {}

private parseId(raw: string | string[] | undefined, nombre = 'identificador'): number {
    const valor = Array.isArray(raw) ? raw[0] : raw;
    const id = Number(valor);
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestError(`El ${nombre} debe ser un entero positivo.`);
    }
    return id;
  }

  listarNomenclador = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.service.inicializarNomencladorSiVacio();
      const items = await this.service.listarNomenclador();
      res.json(items);
    } catch (err) {
      next(err);
    }
  };

  obtenerPrestacion = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = this.parseId(req.params.id, 'identificador de prestación');
      const prestacion = await this.service.obtenerPrestacionPorId(id);
      res.json(prestacion);
    } catch (err) {
      next(err);
    }
  };

  crearPrestacion = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { codigo, descripcion, precioBase } = req.body;
      if (!codigo || !descripcion || precioBase === undefined || isNaN(precioBase)) {
        throw new BadRequestError('Código, descripción y precioBase numérico son obligatorios.');
      }
      const creada = await this.service.crearPrestacion(codigo, descripcion, Number(precioBase));
      res.status(201).json(creada);
    } catch (err) {
      next(err);
    }
  };

  actualizarPrestacion = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = this.parseId(req.params.id, 'identificador de prestación');
      const { codigo, descripcion, precioBase } = req.body;
      if (!codigo || !descripcion || precioBase === undefined || isNaN(precioBase)) {
        throw new BadRequestError('Código, descripción y precioBase numérico son obligatorios.');
      }
      const actualizada = await this.service.actualizarPrestacion(
        id,
        codigo,
        descripcion,
        Number(precioBase),
      );
      res.json(actualizada);
    } catch (err) {
      next(err);
    }
  };

  eliminarPrestacion = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = this.parseId(req.params.id, 'identificador de prestación');
      await this.service.eliminarPrestacion(id);
      res.json({ mensaje: 'Prestación eliminada correctamente.' });
    } catch (err) {
      next(err);
    }
  };

  simularCalculo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { tipoCobertura, valorBase, copagoFijo, entidadNombre } = req.body;
      if (valorBase === undefined || isNaN(valorBase)) {
        throw new BadRequestError('El valor base es obligatorio y debe ser numérico.');
      }
      const resultado = this.calculador.calcular(
        tipoCobertura,
        Number(valorBase),
        copagoFijo !== undefined ? Number(copagoFijo) : undefined,
        entidadNombre,
      );
      res.json(resultado);
    } catch (err) {
      next(err);
    }
  };

  registrarCargo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const {
        pacienteId,
        codigoPrestacion,
        tipoCobertura,
        copagoFijo,
        entidadNombre,
        eventoOrigenId,
      } = req.body;
      if (!pacienteId || !codigoPrestacion || !tipoCobertura) {
        throw new BadRequestError(
          'Faltan parámetros requeridos: pacienteId, codigoPrestacion o tipoCobertura.',
        );
      }
      const cargoGuardado = await this.service.registrarCargo({
        pacienteId: Number(pacienteId),
        codigoPrestacion,
        tipoCobertura,
        copagoFijo: copagoFijo !== undefined ? Number(copagoFijo) : undefined,
        entidadNombre,
        eventoOrigenId,
      });
      res.status(201).json(cargoGuardado);
    } catch (err) {
      next(err);
    }
  };

  obtenerCargo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = this.parseId(req.params.id, 'identificador de cargo');
      const cargo = await this.service.obtenerCargoPorId(id);
      res.json(cargo);
    } catch (err) {
      next(err);
    }
  };

  actualizarCargo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = this.parseId(req.params.id, 'identificador de cargo');
      const { tipoCobertura, copagoFijo, entidadNombre } = req.body;
      if (!tipoCobertura) {
        throw new BadRequestError('Parámetros inválidos para actualizar el cargo.');
      }
      const actualizado = await this.service.actualizarCargo(
        id,
        tipoCobertura,
        copagoFijo !== undefined ? Number(copagoFijo) : undefined,
        entidadNombre,
      );
      res.json(actualizado);
    } catch (err) {
      next(err);
    }
  };

  eliminarCargo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const id = this.parseId(req.params.id, 'identificador de cargo');
      await this.service.eliminarCargo(id);
      res.json({ mensaje: 'Cargo eliminado correctamente.' });
    } catch (err) {
      next(err);
    }
  };

  obtenerCuentaPaciente = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pacienteId = this.parseId(req.params.pacienteId, 'identificador de paciente');
      const cargos = await this.service.obtenerCargosPorPaciente(pacienteId);
      const totalAdeudadoPaciente = cargos
        .filter((c) => c.estado === 'PENDIENTE')
        .reduce((acum, c) => acum + Number(c.cargoPaciente), 0);
      const totalLiquidadoTerceros = cargos
        .filter((c) => c.estado === 'PENDIENTE')
        .reduce((acum, c) => acum + Number(c.cargoTercero), 0);

      res.json({
        pacienteId,
        totalAdeudadoPaciente,
        totalLiquidadoTerceros,
        cargos,
      });
    } catch (err) {
      next(err);
    }
  };

  liquidarCuenta = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const pacienteId = this.parseId(req.params.pacienteId, 'identificador de paciente');
      const { nombrePaciente } = req.body || {};
      const facturas = await this.service.liquidarCuentaPaciente(pacienteId, nombrePaciente);
      res.status(201).json({
        mensaje: 'Cuenta liquidada y comprobantes emitidos correctamente.',
        facturas,
      });
    } catch (err) {
      next(err);
    }
  };

  listarFacturas = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const facturas = await this.service.listarFacturas();
      res.json(facturas);
    } catch (err) {
      next(err);
    }
  };
}