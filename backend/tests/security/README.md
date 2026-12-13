# Suite de seguridad (Puntos 01 a 03)

## Ejecución

```bash
npm run test:security
```

> Ejecutar desde la carpeta `backend/`.

## Estrategia de pruebas

- Se usa la **app real** (`src/app.ts`) con **supertest** para pruebas HTTP.
- Corren con código real de autenticación/autorización/JWT (middlewares y servicios reales).
- **No hay base de datos de test**: se reemplaza solo la capa de persistencia (`AppDataSource.getRepository(...)`) por dobles en memoria en `tests/helpers/`.
- Esto permite validar controles de seguridad sin tocar `backend/src` ni depender de PostgreSQL.
- Los métodos de repositorio no soportados por el doble fallan explícitamente con: `método no implementado en el doble: <nombre>`.

## Cobertura implementada

| Punto | Archivo | Casos | Qué demuestra |
|---|---|---:|---|
| 01 | `tests/security/punto01-deny-by-default.security.test.ts` | 8 | Deny-by-default: rutas públicas mínimas, 401 sin token, 403 por rol, y accesos permitidos con status exacto (incluye facturación para Administrativo). |
| 02 | `tests/security/punto02-sin-registro-publico.security.test.ts` | 4 | No existe registro público (`/register` 404), `/auth/usuarios` protegido (401/403), y alta por admin con roles forzados a `[]` ignorando roles del body. |
| 03 | `tests/security/punto03-jwt-endurecido.security.test.ts` | 6 | Endurecimiento JWT/sesión: rechazo de tokens inválidos, usuario inactivo, `tokenVersion` vieja, validación de password y rate limit de login (429). |
| Smoke | `tests/security/fase1-smoke.security.test.ts` | 2 | Verificación mínima de wiring: ruta protegida rechaza sin token y acepta con token válido. |

## Fuera de alcance en esta etapa

- **No implementados en esta etapa:** Puntos **04**, **05** y **06**.
- **Fuera de alcance por requerir DB real:** Puntos **10** y **12**.

## Hallazgo relevante

- El test de Punto 01 detectó una discrepancia en la matriz de permisos: se registraba `'/api/facturacion'` en lugar de `'/facturacion'`.
- Se corrigió en `backend/src/modules/iam/adapters/middlewares/matrizPermisos.ts` línea **88** y el test ahora verifica acceso correcto de rol Administrativo sobre `/api/v1/facturacion/facturas`.

## Fallas previas ajenas a esta suite

- `tests/modules/integracion/tests/FlujosEntreModulos.unit.test.ts`: falla por desalineación de tipos/contratos de `ICamaRepository` y uso de propiedades no presentes (`numero`, `version`) en tipos actuales.
- `tests/modules/recursos-camas/tests/ServiciosRecursosCamas.unit.test.ts`: falla por DTOs/entidades desactualizados frente a interfaces actuales (`CreateCamaDto`, `ResponseCamaDto`, `CreateInsumoDto` con `precio`).