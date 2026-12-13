import { AppDataSource } from '../data-source';
import { iamModule } from '../modules/iam/iam.module';

async function main() {
  await AppDataSource.initialize();

  const admin = await iamModule.service.createUsuario({
    nombre: 'Administrador',
    apellido: 'Inicial',
    email: process.env.ADMIN_EMAIL ?? '',
    password: process.env.ADMIN_PASSWORD ?? '',
  });
  await iamModule.service.assignRoles(admin.id, { roles: ['Administrador'] });

  console.log(`Administrador creado: ${admin.email}`);
  await AppDataSource.destroy();
}

main().catch((err) => {
  console.error('No se pudo crear el administrador:', err.message);
  process.exit(1);
});
