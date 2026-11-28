import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * `historial_estados_cama.usuario_id` guardaba un entero que mandaba el cliente.
 * Ahora es el id (uuid) del usuario autenticado de IAM, así que la columna pasa
 * a texto. Los valores viejos se conservan convertidos (`'1'`, `'0'`...): eran
 * datos declarados por el cliente y NO identifican a un usuario real.
 *
 * Ejecutar ANTES de arrancar con `DB_SYNCHRONIZE=true`: si TypeORM sincroniza
 * primero, borra y recrea la columna y falla por ser NOT NULL con filas existentes.
 */
export class HistorialCamaUsuarioIdComoTexto1794787200000
  implements MigrationInterface
{
  name = 'HistorialCamaUsuarioIdComoTexto1794787200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "historial_estados_cama"
        ALTER COLUMN "usuario_id" TYPE character varying(64)
        USING "usuario_id"::character varying
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Solo es reversible si todos los valores son numéricos (los uuid reales no lo son).
    await queryRunner.query(`
      ALTER TABLE "historial_estados_cama"
        ALTER COLUMN "usuario_id" TYPE integer
        USING "usuario_id"::integer
    `);
  }
}
