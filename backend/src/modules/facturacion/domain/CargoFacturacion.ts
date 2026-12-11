export interface CargoFacturacion {
  id: number;
  pacienteId: number;
  concepto: string;
  valorBase: number;
  tipoCobertura: string;
  cargoPaciente: number;
  cargoTercero: number;
  enteAFacturar: string | null;
  estado: string;
  eventoOrigenId: string | null;
  facturaId?: number | null;
  fechaCarga: Date;
}