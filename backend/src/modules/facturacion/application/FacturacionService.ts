import { BadRequestError, ConflictError, NotFoundError } from '../../../shared/errors';
import { CargoFacturacion } from '../domain/CargoFacturacion';
import { Factura } from '../domain/Factura';
import { ICargoFacturacionRepository } from '../domain/ICargoFacturacionRepository';
import { IFacturaRepository } from '../domain/IFacturaRepository';
import { INomencladorRepository } from '../domain/INomencladorRepository';
import { NomencladorPrestacion } from '../domain/NomencladorPrestacion';
import { CalculadorFacturacionService } from './CalculadorFacturacionService';

export interface RegistrarCargoDTO {
  pacienteId: number;
  codigoPrestacion: string;
  tipoCobertura: 'PUBLICA' | 'PREPAGA' | 'PARTICULAR';
  copagoFijo?: number;
  entidadNombre?: string;
  eventoOrigenId?: string;
}

export class FacturacionService {
  constructor(
    private readonly cargoRepo: ICargoFacturacionRepository,
    private readonly nomencladorRepo: INomencladorRepository,
    private readonly facturaRepo: IFacturaRepository,
    private readonly calculador: CalculadorFacturacionService,
  ) {}

  async listarNomenclador(): Promise<NomencladorPrestacion[]> {
    return this.nomencladorRepo.findAllActivos();
  }

  async obtenerPrestacionPorId(id: number): Promise<NomencladorPrestacion> {
    const prestacion = await this.nomencladorRepo.findActivoById(id);
    if (!prestacion) {
      throw new NotFoundError(`No se encontró la prestación con ID #${id}.`);
    }
    return prestacion;
  }

  async crearPrestacion(
    codigo: string,
    descripcion: string,
    precioBase: number,
  ): Promise<NomencladorPrestacion> {
    const codigoLimpio = codigo.toUpperCase().trim();
    const existente = await this.nomencladorRepo.findByCodigo(codigoLimpio);

    if (existente) {
      if (existente.activo) {
        throw new ConflictError(
          `Ya existe una prestación activa registrada con el código "${codigoLimpio}".`,
        );
      }
      existente.descripcion = descripcion.trim();
      existente.precioBase = precioBase;
      existente.activo = true;
      return this.nomencladorRepo.save(existente);
    }

    return this.nomencladorRepo.create({
      codigo: codigoLimpio,
      descripcion: descripcion.trim(),
      precioBase,
      activo: true,
    });
  }

  async actualizarPrestacion(
    id: number,
    codigo: string,
    descripcion: string,
    precioBase: number,
  ): Promise<NomencladorPrestacion> {
    const prestacion = await this.obtenerPrestacionPorId(id);
    const codigoLimpio = codigo.toUpperCase().trim();

    if (codigoLimpio !== prestacion.codigo) {
      const duplicado = await this.nomencladorRepo.findByCodigo(codigoLimpio);
      if (duplicado && duplicado.id !== id) {
        throw new ConflictError(
          `Ya existe otra prestación con el código "${codigoLimpio}".`,
        );
      }
    }

    prestacion.codigo = codigoLimpio;
    prestacion.descripcion = descripcion.trim();
    prestacion.precioBase = precioBase;

    return this.nomencladorRepo.save(prestacion);
  }

  async eliminarPrestacion(id: number): Promise<void> {
    const prestacion = await this.obtenerPrestacionPorId(id);
    prestacion.activo = false;
    await this.nomencladorRepo.save(prestacion);
  }

  async registrarCargo(datos: RegistrarCargoDTO): Promise<CargoFacturacion> {
    if (datos.eventoOrigenId) {
      const cargoPrevio = await this.cargoRepo.findByEventoOrigenId(datos.eventoOrigenId);
      if (cargoPrevio) {
        throw new ConflictError(
          `El evento "${datos.eventoOrigenId}" ya fue procesado anteriormente (Cargo #${cargoPrevio.id}).`,
        );
      }
    }

    const prestacion = await this.nomencladorRepo.findActivoByCodigo(datos.codigoPrestacion);
    if (!prestacion) {
      throw new NotFoundError(
        `La prestación con código "${datos.codigoPrestacion}" no existe en el nomenclador.`,
      );
    }

    const calculo = this.calculador.calcular(
      datos.tipoCobertura,
      Number(prestacion.precioBase),
      datos.copagoFijo,
      datos.entidadNombre,
    );

    return this.cargoRepo.create({
      pacienteId: datos.pacienteId,
      concepto: prestacion.descripcion,
      valorBase: calculo.valorBase,
      tipoCobertura: calculo.tipoCobertura,
      cargoPaciente: calculo.cargoPaciente,
      cargoTercero: calculo.cargoTercero,
      enteAFacturar: calculo.enteAFacturar,
      estado: 'PENDIENTE',
      eventoOrigenId: datos.eventoOrigenId ?? null,
    });
  }

  async obtenerCargosPorPaciente(pacienteId: number): Promise<CargoFacturacion[]> {
    return this.cargoRepo.findByPacienteId(pacienteId);
  }

  async obtenerCargoPorId(id: number): Promise<CargoFacturacion> {
    const cargo = await this.cargoRepo.findById(id);
    if (!cargo) {
      throw new NotFoundError(`No se encontró el cargo #${id}.`);
    }
    return cargo;
  }

  async actualizarCargo(
    id: number,
    tipoCobertura: 'PUBLICA' | 'PREPAGA' | 'PARTICULAR',
    copagoFijo?: number,
    entidadNombre?: string,
  ): Promise<CargoFacturacion> {
    const cargo = await this.obtenerCargoPorId(id);

    if (cargo.estado === 'FACTURADO') {
      throw new ConflictError(
        'No se puede modificar un cargo que ya ha sido facturado o liquidado.',
      );
    }

    const prestacion = await this.nomencladorRepo.findActivoByDescripcion(cargo.concepto);
    const valorBase = prestacion ? Number(prestacion.precioBase) : Number(cargo.valorBase);

    const calculo = this.calculador.calcular(
      tipoCobertura,
      valorBase,
      copagoFijo,
      entidadNombre,
    );

    cargo.tipoCobertura = calculo.tipoCobertura;
    cargo.cargoPaciente = calculo.cargoPaciente;
    cargo.cargoTercero = calculo.cargoTercero;
    cargo.enteAFacturar = calculo.enteAFacturar;

    return this.cargoRepo.save(cargo);
  }

  async eliminarCargo(id: number): Promise<void> {
    const cargo = await this.obtenerCargoPorId(id);

    if (cargo.estado === 'FACTURADO') {
      throw new ConflictError(
        'No se puede eliminar un cargo que ya forma parte de un comprobante emitido.',
      );
    }

    await this.cargoRepo.remove(cargo);
  }

  async liquidarCuentaPaciente(
    pacienteId: number,
    nombrePaciente?: string,
  ): Promise<Factura[]> {
    const cargosPendientes = await this.cargoRepo.findPendientesByPacienteId(pacienteId);

    if (cargosPendientes.length === 0) {
      throw new BadRequestError('El paciente no tiene cargos pendientes de liquidación.');
    }

    const facturasGeneradas: Factura[] = [];
    const totalPaciente = cargosPendientes.reduce(
      (acc, c) => acc + Number(c.cargoPaciente),
      0,
    );

    if (totalPaciente > 0) {
      const count = await this.facturaRepo.count();
      const guardada = await this.facturaRepo.create({
        numeroComprobante: `FAC-P-${String(count + 1).padStart(6, '0')}`,
        pacienteId,
        tipoLiquidacion: 'PACIENTE',
        destinatario: nombrePaciente || `Paciente #${pacienteId}`,
        montoTotal: totalPaciente,
        estado: 'EMITIDA',
      });
      facturasGeneradas.push(guardada);

      for (const cargo of cargosPendientes) {
        if (Number(cargo.cargoPaciente) > 0) {
          cargo.facturaId = guardada.id;
        }
      }
    }

    const mapaTerceros = new Map<string, number>();
    for (const cargo of cargosPendientes) {
      const montoTercero = Number(cargo.cargoTercero);
      if (montoTercero > 0) {
        const ente = cargo.enteAFacturar || 'Entidad Tercera';
        mapaTerceros.set(ente, (mapaTerceros.get(ente) || 0) + montoTercero);
      }
    }

    for (const [ente, montoTotal] of mapaTerceros.entries()) {
      const count = await this.facturaRepo.count();
      const guardada = await this.facturaRepo.create({
        numeroComprobante: `LIQ-T-${String(count + 1).padStart(6, '0')}`,
        pacienteId,
        tipoLiquidacion: 'TERCERO',
        destinatario: ente,
        montoTotal,
        estado: 'EMITIDA',
      });
      facturasGeneradas.push(guardada);

      for (const cargo of cargosPendientes) {
        if (
          (cargo.enteAFacturar || 'Entidad Tercera') === ente &&
          Number(cargo.cargoTercero) > 0 &&
          !cargo.facturaId
        ) {
          cargo.facturaId = guardada.id;
        }
      }
    }

    for (const cargo of cargosPendientes) {
      cargo.estado = 'FACTURADO';
    }
    await this.cargoRepo.saveMany(cargosPendientes);

    return facturasGeneradas;
  }

  async listarFacturas(): Promise<Factura[]> {
    return this.facturaRepo.findAll();
  }

  async inicializarNomencladorSiVacio(): Promise<void> {
    // El nomenclador inicia vacío para carga manual desde el Back-Office
  }
}