export interface Factura {
  id: number;
  numeroComprobante: string;
  pacienteId: number;
  tipoLiquidacion: string;
  destinatario: string;
  montoTotal: number;
  estado: string;
  fechaEmision: Date;
}