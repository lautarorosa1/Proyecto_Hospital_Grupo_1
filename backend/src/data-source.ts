import 'reflect-metadata';
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { join } from 'path';
import { obtenerConfig } from './config/env';


// Toda la configuración sale de src/config/env.ts: variables obligatorias, sin contraseña por
// defecto, y `synchronize` / `logging` apagados salvo que se pidan (y nunca en producción).
const { db } = obtenerConfig();

// Conexión principal de TypeORM
export const AppDataSource = new DataSource({
  type: 'postgres',

  host: db.host,
  port: db.port,
  username: db.username,
  password: db.password,
  database: db.name,

  synchronize: db.synchronize,
  // El log de SQL incluye los parámetros (datos clínicos). Si se enciende en desarrollo,
  // solo errores y advertencias, no cada consulta.
  logging: db.logging ? ['error', 'warn'] : false,

  // Entidades de todos los módulos del proyecto
    entities: [
      join(__dirname, 'modules', '**', 'infrastructure', '*Entity{.js,.ts}'),
    ],

  // Migraciones del proyecto
  migrations: [
    join(__dirname, 'migrations', '**', '*{.js,.ts}'),
  ],

  migrationsTableName: 'migrations',
});