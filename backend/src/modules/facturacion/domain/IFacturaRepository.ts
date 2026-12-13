import { Factura } from './Factura';

export interface IFacturaRepository {
  findAll(): Promise<Factura[]>;
  count(): Promise<number>;
  create(data: Omit<Factura, 'id' | 'fechaEmision'>): Promise<Factura>;
}