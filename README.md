# Proyecto Hospital

Sistema de Información Hospitalaria: aplicación web full stack que digitaliza la operación diaria de un hospital. Cubre el circuito **paciente → turno o guardia → internación → cama → enfermería → facturación**, con control de concurrencia en reservas y asignaciones, avisos en tiempo real y administración de usuarios y roles.

## Funcionalidades

| Módulo | Qué incluye |
|---|---|
| **IAM** | Login con JWT, alta de usuarios por el administrador (sin registro público), roles del personal (RBAC), matriz de permisos por recurso/operación, gestión de usuarios y roles, logout con invalidación de sesión |
| **Admisión** | Pacientes, profesionales y horarios, turnos con reserva segura, entreturnos, lista de espera, guardia con triaje y confirmación de ingreso a internación |
| **Historia Clínica (HCE)** | Alergias, antecedentes familiares, evoluciones médicas, estudios médicos y línea de tiempo del paciente |
| **Atención y Enfermería** | Internaciones, signos vitales (con alerta), indicaciones, medicaciones y administración de dosis, notas de enfermería, protocolos de ingreso |
| **Recursos y Camas** | Habitaciones (internación o consultorio), mapa de camas en vivo, asignación y estados de cama, insumos y stock |
| **Consultorio** | Ocupación de consultorios, agenda del día, sala de espera y notificaciones del profesional |
| **Facturación** | Nomenclador de prestaciones, cargos, cálculo por cobertura (pública, prepaga, particular) con patrón Strategy, cuenta corriente del paciente, liquidación y emisión de facturas |

## Tecnologías

**Backend**
- Node.js + Express 5
- TypeScript (ejecución con `tsx`)
- TypeORM + PostgreSQL (`pg`)
- JWT (`jsonwebtoken`) y `bcryptjs`
- `cors`, `helmet`, `express-rate-limit`, `dotenv`, `reflect-metadata`
- Pruebas con el test runner nativo de Node (`node:test`)

**Frontend**
- Vue 3 + Vite
- Vue Router
- Pinia
- Axios
- Tailwind CSS 4
- SweetAlert2
- Vitest + Vue Test Utils + jsdom
- ESLint, oxlint y Prettier

## Arquitectura

Monolito modular con **arquitectura hexagonal** (puertos y adaptadores) dentro de cada módulo. Los módulos se comunican entre sí por **eventos de dominio** (bus en memoria) y por **puertos / fachadas síncronas**, sin importar clases de otros módulos. El detalle está en [`backend/INTERACCIONES.md`](backend/INTERACCIONES.md).

| Capa | Carpeta | Responsabilidad |
|---|---|---|
| Adaptadores | `adapters/` | Rutas y controladores HTTP |
| Aplicación | `application/` | Casos de uso, validaciones y DTOs |
| Dominio | `domain/` | Reglas de negocio e interfaces (puertos) |
| Infraestructura | `infrastructure/` | Entidades TypeORM, repositorios y notificadores |

Patrones aplicados: **State** (estados del turno), **Builder** (protocolos de ingreso), **Strategy** (cobertura en facturación), **Repository**, **DTO** y **Observer** (bus de eventos).

Concurrencia: bloqueo optimista con columna `version` en turnos, bloqueo pesimista (`FOR UPDATE`) en camas e inventario, `SKIP LOCKED` en la lista de espera e índices únicos parciales en consultorio y guardia.

Tiempo real: **Server-Sent Events** autenticados (mapa de camas, alertas de guardia, lista de espera, consultorio). El frontend los consume con `fetch` + header `Authorization` (`useEventStream`), porque `EventSource` no permite mandar el token.

## Estructura del proyecto

```text
Proyecto_Hospital/
├── Documentación técnica y arquitectónica — Sistema de Información Hospitalaria.docx
├── backend/
│   ├── src/
│   │   ├── modules/                   # Un módulo por área, con capas hexagonales
│   │   │   ├── admision/              # pacientes, profesionales, horarios,
│   │   │   │                          #   turnos, guardia, ingresos-internacion
│   │   │   ├── historia-clinica/      # Alergias, antecedentes, evoluciones, estudios, línea de tiempo
│   │   │   ├── atencion-enfermeria/   # Internaciones, signos vitales, medicación, notas, protocolos
│   │   │   ├── recursos-camas/        # Habitaciones, camas, insumos, inventario
│   │   │   ├── consultorio/           # Ocupación de salas, agenda, notificaciones
│   │   │   ├── iam/                   # Usuarios, roles, permisos, JWT, matriz RBAC
│   │   │   └── facturacion/           # Nomenclador, cargos, facturas, estrategias de cobertura
│   │   ├── config/                    # Validación de variables de entorno
│   │   ├── migrations/                # Migraciones de TypeORM (HCE)
│   │   ├── shared/                    # Bus de eventos, SSE, HTTP auth, errores y errorHandler
│   │   ├── app.ts                     # Configuración de Express y montaje de rutas
│   │   ├── container.ts               # Ensamblado de los módulos
│   │   ├── data-source.ts             # Conexión a PostgreSQL
│   │   └── server.ts                  # Punto de entrada
│   ├── tests/                         # Pruebas unitarias y de integración (fuera de src)
│   ├── INTERACCIONES.md               # Eventos y puertos entre módulos
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── src/
    │   ├── modules/                   # Un módulo por área: views, components, services, utils, routes.js
    │   │   ├── admision/              # pacientes, profesionales, turnos, guardia, ingresos-internacion
    │   │   ├── historia-clinica/
    │   │   ├── atencion-enfermeria/
    │   │   ├── recursos-camas/        # camas, habitaciones, insumos
    │   │   ├── consultorio/
    │   │   └── facturacion/           # Back-office: nomenclador, cargos, liquidación
    │   ├── shared/                    # ConfirmModal, useEventStream (SSE), validators, formato, Home/NotFound
    │   ├── stores/                    # Pinia (authStore)
    │   ├── services/                  # Axios (api.js), auth e IAM admin
    │   ├── views/                     # Login y administración IAM (usuarios, roles)
    │   ├── router/                    # Router global con guards por autenticación y rol
    │   └── main.js
    ├── tests/                         # Pruebas con Vitest
    ├── CAMBIOS_INTEGRACION.md         # Cambios de UI por la integración entre módulos
    └── package.json
```

## Flujo de trabajo con Git

> **Regla fundamental:** NUNCA se programa directamente sobre `main` ni `development`. Todo desarrollo se realiza en una rama propia y se integra a `development` mediante un Pull Request (PR).

Cada vez que comiences una nueva tarea o funcionalidad:

1. **Actualizar la rama base (`development`):**
   ```bash
   git checkout development
   git pull origin development
   ```

2. **Crear la rama de funcionalidad:**
   ```bash
   git checkout -b feat/mi-modulo/tarea
   ```
   *(Ejemplo: `git checkout -b feat/admision/agenda-turnos`)*

3. **Desarrollar y guardar cambios (commits atómicos e imperativos):**
   ```bash
   git add .
   git commit -m "feat(modulo): breve descripcion de lo que hiciste"
   ```

4. **Subir la rama a GitHub:**
   ```bash
   git push -u origin feat/mi-modulo/tarea
   ```

5. **Abrir el Pull Request (PR) apuntando como rama destino a `development` (no a `main`):**
   - En GitHub aparecerá el botón verde **"Compare & pull request"**.
   - Asegurate de que la rama base apunte a **`development`**.
   - Hacé clic en **"Create pull request"** y avisá al equipo para su revisión y merge.

## Requisitos previos

- [Node.js](https://nodejs.org/) `^22.18.0` o `>=24.12.0` (requerido por el frontend)
- [PostgreSQL](https://www.postgresql.org/) en ejecución
- npm

## Instalación y ejecución

### 1. Clonar el repositorio

```bash
git clone <URL_DEL_REPOSITORIO>
cd Proyecto_Hospital
```

### 2. Crear la base de datos en PostgreSQL

Solo hay que crear la base de datos vacía. Las tablas se pueden generar con `DB_SYNCHRONIZE=true` en desarrollo (ver `.env.example`).

**Opción A: desde la terminal con `psql`**

Conectarse a PostgreSQL con el usuario `postgres` (pedirá la contraseña que definiste al instalarlo):

```bash
psql -U postgres
```

Dentro de `psql`, crear la base de datos y salir:

```sql
CREATE DATABASE "Proyecto_Hospital";
\q
```

Las comillas dobles son necesarias para respetar las mayúsculas. Sin ellas, PostgreSQL crea la base como `proyecto_hospital`, y el valor de `DB_NAME` en el `.env` tendría que coincidir con ese nombre en minúsculas.

**Opción B: desde pgAdmin**

1. Abrir pgAdmin y conectarse al servidor.
2. Clic derecho sobre **Databases** → **Create** → **Database...**
3. En **Database** escribir `Proyecto_Hospital` y guardar.

Para comprobar que se creó, ejecutar `\l` dentro de `psql`: debería aparecer en la lista.

### 3. Configurar y levantar el backend

```bash
cd backend
npm install
copy .env.example .env
```

> En Linux o Mac el comando equivalente es `cp .env.example .env`.

Completar el archivo `.env` con los datos de tu entorno. Plantilla alineada con `backend/.env.example`:

```env
NODE_ENV=development
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=tu_usuario
DB_PASSWORD=tu_contraseña
DB_NAME=Proyecto_Hospital
DB_SYNCHRONIZE=true
DB_LOGGING=false
JWT_SECRET=tu_secreto_generado
JWT_EXPIRES_IN=1h
ADMIN_EMAIL=
ADMIN_PASSWORD=
CORS_ORIGINS=http://localhost:5173
```

| Variable | Obligatoria | Descripción |
|---|---|---|
| `PORT` | No (3000) | Puerto del servidor |
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` | Sí (`DB_HOST`/`DB_PORT` tienen default) | Conexión a PostgreSQL |
| `JWT_SECRET` | Sí | Secreto para firmar los tokens, de 32 caracteres o más. Si falta o es débil, el servidor no arranca. Generalo con `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | No (1h) | Duración del token |
| `CORS_ORIGINS` | Sí | Orígenes del frontend separados por coma (ej. `http://localhost:5173`). No acepta `*` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Solo para `npm run crear-admin` | Datos del primer administrador |
| `DB_SYNCHRONIZE` | No (`false` por defecto en código) | Si es `true`, TypeORM crea y modifica las tablas al iniciar. En producción debe ser `false` |
| `DB_LOGGING` | No (`false`) | Si es `true`, muestra errores/advertencias SQL (no cada consulta) |
| `RATE_LIMIT_*`, `TRUST_PROXY`, `JSON_LIMIT`, `SSE_*` | No | Límites de rate, proxy y streams (ver `.env.example`) |

Iniciar el servidor en modo desarrollo:

```bash
npm run dev
```

El backend queda disponible en `http://localhost:3000`. Para comprobar que está activo: `GET http://localhost:3000/health` devuelve `{ "status": "ok" }`.

### 4. Levantar el frontend

En otra terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite indicará la URL en la terminal (por defecto `http://localhost:5173`).

> El frontend apunta a `http://localhost:3000/api/v1` (base en `frontend/src/services/api.js`, sobrescribible con `VITE_API_URL`). Si cambiás el puerto del backend, actualizá esa URL o la variable de entorno.

### 5. Crear el primer usuario

No hay registro público. El primer administrador se crea por consola: completá `ADMIN_EMAIL` y `ADMIN_PASSWORD` en `backend/.env` (contraseña de 10 a 72 caracteres, con mayúscula, minúscula y número) y ejecutá:

```bash
cd backend
npm run crear-admin
```

Después borrá `ADMIN_PASSWORD` del `.env` e iniciá sesión en `http://localhost:5173/login`. El administrador crea al resto del personal desde **Gestión de Usuarios → Nuevo usuario** y después le asigna sus roles.

Roles del personal: `Administrador`, `Médico`, `Enfermero`, `Recepcionista`, `Administrativo` y `Maestranza`. El sistema es solo para el personal: no hay cuentas de paciente y el rol `Paciente` no se puede asignar.

## Scripts disponibles

**Backend** (`/backend`)

| Comando | Descripción |
|---|---|
| `npm run dev` | Inicia el servidor con recarga automática (tsx) |
| `npm run build` | Compila TypeScript a `dist/` |
| `npm test` | Ejecuta las pruebas unitarias (`*.unit.test.ts`) y verifica los tipos de las pruebas |
| `npm start` | Ejecuta la versión compilada |
| `npm run crear-admin` | Crea el primer administrador con `ADMIN_EMAIL` y `ADMIN_PASSWORD` |

**Frontend** (`/frontend`)

| Comando | Descripción |
|---|---|
| `npm run dev` | Inicia el servidor de desarrollo |
| `npm run build` | Genera la build de producción |
| `npm run preview` | Previsualiza la build de producción |
| `npm test` | Ejecuta las pruebas con Vitest |
| `npm run lint` | Ejecuta oxlint y ESLint (con corrección automática) |
| `npm run format` | Formatea el código con Prettier |

## Pruebas

- **Backend:** las pruebas unitarias usan dobles de los repositorios y **no requieren PostgreSQL**. Están en `backend/tests/`, fuera de `src`, por lo que no entran en la compilación. La prueba de integración de `AlergiaRepository` no forma parte de `npm test` y necesita una base descartable; las instrucciones están en [`backend/tests/README.md`](backend/tests/README.md).
- **Frontend:** `npm test` en `/frontend` ejecuta las pruebas de formularios, componentes, utilidades y del store de autenticación.

## Rutas de la API

URL base de negocio: `http://localhost:3000/api/v1`. Prefijos montados en `backend/src/app.ts`:

| Módulo | Prefijo |
|---|---|
| IAM | `/api/v1/auth` (login público; `/me`, `/logout`, `/usuarios`, `/roles` autenticados) |
| Pacientes | `/api/v1/pacientes` |
| Profesionales y horarios | `/api/v1/profesionales` |
| Turnos, entreturnos y lista de espera | `/api/v1/turnos` |
| Guardia (triaje) | `/api/v1/guardia` |
| Confirmación de ingreso a internación | `/api/v1/ingresos-internacion` |
| Historia clínica | `/api/v1/alergias`, `/api/v1/antecedentes-familiares`, `/api/v1/evoluciones-medicas`, `/api/v1/estudios-medicos`, `/api/v1/historia-clinica` |
| Enfermería | `/api/v1/atencion-enfermeria/{internaciones,signos-vitales,indicaciones,medicaciones,administraciones,notas,protocolos}` |
| Recursos y camas | `/api/v1/habitaciones`, `/api/v1/camas`, `/api/v1/insumos` |
| Consultorio | `/api/v1/consultorio` |
| Facturación | `/api/v1/facturacion` (nomenclador, cargos, calcular, cuenta y liquidación, facturas) |
| Estado del servidor | `GET /health` (fuera de `/api/v1`) |

**Streams en tiempo real (SSE, autenticados):**

| Endpoint | Qué emite |
|---|---|
| `GET /api/v1/camas/eventos/stream` | Cambios de estado del mapa de camas |
| `GET /api/v1/guardia/alertas/stream` | Código Rojo y alertas de signos vitales |
| `GET /api/v1/turnos/espera/alertas/stream` | Promoción desde la lista de espera |
| `GET /api/v1/consultorio/habitaciones/stream` | Ocupación de consultorios |
| `GET /api/v1/consultorio/profesionales/:id/stream` | Notificaciones y ocupación del profesional |

## Documentación adicional

- [`backend/INTERACCIONES.md`](backend/INTERACCIONES.md): eventos de dominio, puertos entre módulos y endpoints de Consultorio.
- [`frontend/CAMBIOS_INTEGRACION.md`](frontend/CAMBIOS_INTEGRACION.md): cambios de la interfaz por la integración entre módulos.
- *Documentación técnica y arquitectónica — Sistema de Información Hospitalaria* (`.docx` en la raíz): decisiones de diseño, patrones, base de datos, seguridad y relación entre diseño e implementación.

## Notas de desarrollo

- Por defecto en código, `DB_SYNCHRONIZE` y `DB_LOGGING` son `false`. En desarrollo podés poner `DB_SYNCHRONIZE=true` una vez para crear el esquema (como en `.env.example`). En producción debe quedar en `false` y usarse migraciones. Hay migraciones en `backend/src/migrations/` (antecedentes familiares, evoluciones médicas y estudios médicos); `package.json` no incluye un script para ejecutarlas.
- **Autorización (IAM):** solo `GET /health` y `POST /api/v1/auth/login` son públicas. El resto de `/api/v1` exige JWT válido, sesión activa (`tokenVersion`) y permiso según la matriz de roles por recurso/operación (`matrizPermisos.ts`). El frontend replica el control con guards de Vue Router y `authStore`. Los streams SSE también exigen sesión.
- El bus de eventos es en memoria, sin reintentos.
- Los archivos `.env` no se suben al repositorio. Usá `.env.example` como plantilla y no incluyas tu `.env` real al compartir el proyecto.
