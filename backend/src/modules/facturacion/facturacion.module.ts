import { AppDataSource } from '../../data-source';
import { CargoFacturacionEntity } from './infrastructure/CargoFacturacionEntity';
import { NomencladorPrestacionEntity } from './infrastructure/NomencladorPrestacionEntity';
import { FacturaEntity } from './infrastructure/FacturaEntity';
import { CargoFacturacionRepository } from './infrastructure/CargoFacturacionRepository';
import { NomencladorRepository } from './infrastructure/NomencladorRepository';
import { FacturaRepository } from './infrastructure/FacturaRepository';
import { CalculadorFacturacionService } from './application/CalculadorFacturacionService';
import { FacturacionService } from './application/FacturacionService';
import { FacturacionController } from './adapters/FacturacionController';
import { createFacturacionRoutes } from './adapters/facturacionRoutes';

const cargoRepository = new CargoFacturacionRepository(
  AppDataSource.getRepository(CargoFacturacionEntity),
);
const nomencladorRepository = new NomencladorRepository(
  AppDataSource.getRepository(NomencladorPrestacionEntity),
);
const facturaRepository = new FacturaRepository(
  AppDataSource.getRepository(FacturaEntity),
);

const calculadorService = new CalculadorFacturacionService();
const facturacionService = new FacturacionService(
  cargoRepository,
  nomencladorRepository,
  facturaRepository,
  calculadorService,
);
const facturacionController = new FacturacionController(
  facturacionService,
  calculadorService,
);

export const facturacionModule = {
  controller: facturacionController,
  routes: createFacturacionRoutes(facturacionController),
};