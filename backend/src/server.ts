import 'dotenv/config';
import { obtenerConfig } from './config/env';

// Falla rápido y con un mensaje claro si falta o es débil alguna variable obligatoria.
let config: ReturnType<typeof obtenerConfig>;
try {
  config = obtenerConfig();
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}

// Se cargan después de validar la configuración (la conexión a la DB la lee al importarse).
async function main() {
  const { AppDataSource } = await import('./data-source');
  const { createApp } = await import('./app');
  const { initSubscribers } = await import('./shared/events/initSubscribers');

  await AppDataSource.initialize();
  console.log('Base de datos conectada');
  initSubscribers();
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`Server running on port ${config.port}`);
  });
}

main().catch((err) => {
  // Solo el mensaje: el objeto completo puede arrastrar datos de la conexión.
  console.error('No se pudo iniciar el servidor:', err instanceof Error ? err.message : err);
  process.exit(1);
});
