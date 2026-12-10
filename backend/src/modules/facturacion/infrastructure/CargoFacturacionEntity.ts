import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('cargos_facturacion')
export class CargoFacturacionEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'integer' })
  pacienteId!: number;

  @Column({ type: 'varchar', length: 200 })
  concepto!: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  valorBase!: number;

  @Column({ type: 'varchar', length: 30 })
  tipoCobertura!: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  cargoPaciente!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  cargoTercero!: number;

  @Column({ type: 'varchar', length: 120, nullable: true })
  enteAFacturar!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'PENDIENTE' })
  estado!: string;

  @Column({ type: 'varchar', length: 100, nullable: true, unique: true })
  eventoOrigenId!: string | null;

  @Column({ type: 'integer', nullable: true })
  facturaId!: number | null;

  @CreateDateColumn({ type: 'timestamp with time zone' })
  fechaCarga!: Date;
}