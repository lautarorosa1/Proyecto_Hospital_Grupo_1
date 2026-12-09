# API - Módulo IAM (Identidad y Accesos)

**Módulo:** Identidad y Accesos (IAM)  
**Responsable Asignado:** Nacho  
**URLs Base Disponibles:**
- `http://localhost:3000`
- `http://localhost:3000/api/v1/iam`

> El login es la excepción: solo existe en `http://localhost:3000/auth/login`.

---

## 📌 Tabla General de Endpoints

| Método | Ruta | Descripción | Permisos/Roles requeridos | Código de respuesta |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Iniciar sesión y obtener token JWT | Público | `200` / `400` / `401` / `403` / `429` |
| `POST` | `/auth/logout` | Cerrar sesión y anular los tokens del usuario | Autenticado (`JWT`) | `200` / `401` |
| `GET` | `/auth/me` | Obtener perfil del usuario autenticado | Autenticado (`JWT`) | `200` / `401` / `404` |
| `GET` | `/roles` | Listar todos los roles del sistema y cantidad de usuarios | `Administrador` | `200` / `401` / `403` |
| `POST` | `/roles` | Crear un nuevo rol en el sistema | `Administrador` | `201` / `400` / `403` / `409` |
| `PUT` | `/roles/:id` | Actualizar nombre o descripción de un rol | `Administrador` | `200` / `400` / `403` / `404` / `409` |
| `DELETE` | `/roles/:id` | Eliminar un rol no esencial sin usuarios asignados | `Administrador` | `200` / `400` / `403` / `404` / `409` |
| `GET` | `/usuarios` | Listar todos los usuarios con sus roles y estado | `Administrador` | `200` / `401` / `403` |
| `POST` | `/usuarios` | Crear un usuario sin roles | `Administrador` | `201` / `400` / `401` / `403` / `409` |
| `GET` | `/usuarios/:id` | Obtener el detalle de un usuario por UUID | `Administrador` | `200` / `401` / `403` / `404` |
| `PUT` | `/usuarios/:id` | Actualizar datos básicos del usuario (`nombre`, `apellido`, `email`) | `Administrador` | `200` / `400` / `403` / `404` / `409` |
| `PATCH` | `/usuarios/:id/estado` | Activar o desactivar usuario (baja lógica) | `Administrador` | `200` / `401` / `403` / `404` |
| `POST` | `/usuarios/:id/roles` | Asignar uno o más roles a un usuario | `Administrador` | `200` / `400` / `403` / `404` |
| `DELETE` | `/usuarios/:id/roles/:rolId` | Quitar un rol específico a un usuario | `Administrador` | `200` / `400` / `403` / `404` |

---

## 🔐 1. Autenticación y Perfil (`/auth`)

### Iniciar Sesión (`POST /auth/login`)
```json
{
  "email": "nacho@hospital.com",
  "password": "Password123!"
}
```

Es la única ruta pública de IAM. Después de 10 intentos fallidos desde la misma IP en 15 minutos responde `429`.

### Cerrar Sesión (`POST /auth/logout`)
Requiere el token y no lleva body. Anula **todos** los tokens del usuario, así que también cierra la sesión en otros dispositivos.

### Perfil Actual (`GET /auth/me`)
Requiere header `Authorization: Bearer <JWT_TOKEN>`.

---

## 🛡️ 2. Gestión de Roles (`/roles`) — Requiere Rol `Administrador`

### Listar Roles (`GET /roles`)
Asegura la existencia de los 6 roles base del personal del hospital y devuelve cada rol con la cantidad de usuarios que lo tienen asignado.

#### Response (`200 OK`):
```json
[
  {
    "id": 1,
    "nombre": "Administrador",
    "descripcion": "",
    "permisos": [],
    "cantidadUsuarios": 1,
    "esEsencial": true
  },
  {
    "id": 2,
    "nombre": "Médico",
    "descripcion": "",
    "permisos": [],
    "cantidadUsuarios": 3,
    "esEsencial": true
  }
]
```

### Crear Rol (`POST /roles`)
#### Request Body:
```json
{
  "nombre": "Auditor Médico",
  "descripcion": "Auditoría de historias clínicas y facturación"
}
```

### Actualizar Rol (`PUT /roles/:id`)
#### Request Body:
```json
{
  "nombre": "Auditor Clínico",
  "descripcion": "Descripción actualizada"
}
```

### Eliminar Rol (`DELETE /roles/:id`)
Elimina un rol personalizado siempre que no sea uno de los 6 roles esenciales del hospital ni tenga usuarios asociados.

---

## 👥 3. Gestión de Usuarios y Asignación de Roles (`/usuarios`) — Requiere Rol `Administrador`

### Listar Usuarios (`GET /usuarios`)
Devuelve todos los usuarios ordenados por fecha de creación descendente, incluyendo `activo`, `roles` y `rolesDetalle`.

### Crear Usuario (`POST /usuarios`)
Reemplaza al registro público, que ya no existe. Solo lo usa el `Administrador`.
```json
{
  "nombre": "Ana",
  "apellido": "Paz",
  "email": "ana@hospital.com",
  "password": "ClaveSegura2026"
}
```
- El usuario se crea **sin roles**. Si el body trae `roles`, se ignora. Los roles se asignan después con `POST /usuarios/:id/roles`.
- La contraseña debe tener entre 10 y 72 caracteres, con mayúscula, minúscula y número. Si no cumple → `400`.
- La respuesta es el perfil creado. No devuelve token.
- En el frontend: **Gestión de Usuarios → Nuevo usuario** (`/admin/usuarios/nuevo`).

### Crear el primer Administrador
Como solo un `Administrador` puede crear usuarios, el primero se crea por consola:
1. Completar `ADMIN_EMAIL` y `ADMIN_PASSWORD` en `backend/.env`.
2. Desde `backend/`, ejecutar `npm run crear-admin`.
3. Borrar `ADMIN_PASSWORD` del `.env`.

### Actualizar Usuario (`PUT /usuarios/:id`)
```json
{
  "nombre": "Ignacio",
  "apellido": "González",
  "email": "nacho.gonzalez@hospital.com"
}
```

### Alternar Estado Activo/Inactivo (`PATCH /usuarios/:id/estado`)
Al desactivar un usuario, sus tokens dejan de servir en el momento. Si se lo vuelve a activar, tiene que iniciar sesión de nuevo.
```json
{
  "activo": false
}
```

### Asignar Rol(es) a Usuario (`POST /usuarios/:id/roles`)
Permite asignar por `rolId` numérico o por arreglo de nombres `roles`:
```json
{
  "rolId": 2
}
```
o bien:
```json
{
  "roles": ["Médico", "Enfermero"]
}
```
- El sistema es solo para el personal del hospital, así que no hay cuentas de paciente. Si se intenta asignar un rol llamado `Paciente` (por `rolId` o por nombre) → `400`.

### Quitar Rol a Usuario (`DELETE /usuarios/:id/roles/:rolId`)
Desvincula el `rolId` indicado de la tabla intermedia `usuario_roles` y devuelve el usuario actualizado.

---

## 🖥️ 4. Vista de Login y Acceso por Rol en el Frontend

### Vista de Login (`/login`)
- Consume `POST /auth/login` y guarda `token` y `usuario` en `localStorage` (store `useAuthStore`).
- Se muestra a pantalla completa, sin la barra de navegación.
- Si el usuario intentó abrir una ruta sin sesión, después del login vuelve a esa ruta (`/login?redirect=/ruta`). Si no, va al inicio (`/`).
- Si el backend responde `401` en cualquier petición, la sesión se cierra y se redirige a `/login?sesion=expirada`, donde se muestra el aviso correspondiente.

### Qué puede ver y tocar cada rol
Todas las rutas exigen sesión iniciada, salvo `/login`. Además, el guard del router consulta `authStore.puedeAcceder(ruta)`, que busca la ruta en la tabla `ROLES_POR_RUTA` de `frontend/src/stores/authStore.js`. El rol `Administrador` accede a todo. Las rutas que no figuran en la tabla (por ejemplo `/`) quedan habilitadas para cualquier usuario logueado.

| Ruta (y sus subrutas) | Roles permitidos (además de `Administrador`) |
| :--- | :--- |
| `/admin/*` | Solo `Administrador` |
| `/admision` | Médico, Enfermero, Recepcionista, Administrativo |
| `/pacientes` | Médico, Enfermero, Recepcionista, Administrativo |
| `/pacientes/create`, `/pacientes/edit/:id` | Recepcionista, Administrativo |
| `/profesionales` | Médico, Enfermero, Recepcionista, Administrativo |
| `/profesionales/create`, `/profesionales/edit/:id` | Administrativo |
| `/turnos` | Médico, Recepcionista, Administrativo |
| `/turnos/generar` | Recepcionista |
| `/guardia` | Médico, Enfermero, Recepcionista |
| `/historia-clinica` | Médico, Enfermero |
| `/atencion-enfermeria` | Médico, Enfermero |
| `/recursos-camas` | Médico, Enfermero, Recepcionista, Administrativo, Maestranza |
| `/camas` | Médico, Enfermero, Recepcionista, Administrativo, Maestranza |
| `/camas/create` | Administrativo |
| `/habitaciones` | Administrativo, Maestranza |
| `/habitaciones/create`, `/habitaciones/edit/:id` | Administrativo |
| `/insumos` | Médico, Enfermero, Administrativo |
| `/facturacion` | Administrativo |

Si un usuario entra a una ruta que su rol no tiene permitida, se lo redirige al inicio con el aviso *"No poseés los permisos o roles necesarios..."*.

> Esta tabla controla solo la **navegación del frontend**, para no mostrar pantallas que el usuario no puede usar. La seguridad real está en el backend (sección 5).

---

## 🔒 5. Seguridad de la API en el Backend

### Recorrido de un pedido
El orden de las líneas de `backend/src/app.ts` define qué es público. Lo que está **antes** de `authenticateJWT` es público; todo lo que está **después** pide token.

| Paso | Qué revisa | Si falla |
| :---: | :--- | :--- |
| 1 | ¿Es `GET /health` o `POST /api/v1/auth/login`? Son las únicas rutas públicas. | Sigue al paso 2 |
| 2 | `authenticateJWT`: el token existe, está bien firmado y no venció. | `401` |
| 3 | `verificarSesion`: en la base, el usuario existe, está activo y el token no fue anulado. También carga sus roles actuales y, con la matriz, calcula sus permisos. | `401` |
| 4 | `autorizarPorMatriz`: el usuario tiene el permiso `recurso:operación` que pide ese pedido. | `403` |
| 5 | Las guardas propias del router de cada módulo. | `401` / `403` |

Las rutas de IAM (`/api/v1/auth/...`) no pasan por la matriz: `/auth/usuarios` y `/auth/roles` exigen `Administrador` en su propio router, mientras que `/auth/me` y `/auth/logout` solo piden sesión. Si una ruta no existe, sin token responde `401`, con un rol común `403` y con `Administrador` `404`.

### Matriz de permisos
Está en `backend/src/modules/iam/adapters/middlewares/matrizPermisos.ts`. Cada pedido necesita un permiso con la forma `recurso:operación`:

1. **Recurso:** la primera parte de la ruta después de `/api/v1`. Por ejemplo, `facturacion`.
2. **Operación:** sale del método. `GET` → `leer`, `POST` → `crear`, `PUT` y `PATCH` → `modificar`, `DELETE` → `eliminar`.
3. **Acciones:** si la ruta termina en una acción de la última columna, se usa esa acción. Por ejemplo, `POST /api/v1/facturacion/pacientes/5/liquidar` pide `facturacion:liquidar` y no `facturacion:crear`.

`verificarSesion` arma la lista de permisos del usuario a partir de sus roles (`permisosDeRoles`). Después, `autorizarPorMatriz` controla el permiso con `authorizePermission`. El `Administrador` siempre pasa.

| Recurso | Leer | Crear | Modificar | Eliminar | Acciones |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `pacientes` | Médico, Enfermero, Recepcionista, Administrativo | Recepcionista, Administrativo | Recepcionista, Administrativo | Recepcionista, Administrativo | — |
| `profesionales` | Médico, Enfermero, Recepcionista, Administrativo | Administrativo | Administrativo | Administrativo | — |
| `turnos` | Médico, Recepcionista, Administrativo | Recepcionista, Administrativo | — | — | `atender`: Médico · `cancelar`: Recepcionista, Administrativo |
| `guardia` | Médico, Enfermero, Recepcionista | Enfermero | — | — | — |
| `ingresos-internacion` | — | Médico, Enfermero, Recepcionista, Administrativo | — | — | — |
| `alergias`, `antecedentes-familiares`, `evoluciones-medicas`, `estudios-medicos` | Médico, Enfermero | Médico, Enfermero | Médico, Enfermero | Médico, Enfermero | — |
| `historia-clinica` | Médico, Enfermero | — | — | — | — |
| `atencion-enfermeria` | Médico, Enfermero | Médico, Enfermero | Médico, Enfermero | Médico, Enfermero | — |
| `consultorio` | Médico, Enfermero, Recepcionista, Administrativo, Maestranza | Médico, Enfermero | — | — | — |
| `camas` | Médico, Enfermero, Recepcionista, Administrativo, Maestranza | Administrativo | Enfermero, Administrativo, Maestranza | — | `asignaciones`: Médico, Enfermero · `limpieza`: solo Administrador |
| `habitaciones` | Médico, Enfermero, Recepcionista, Administrativo, Maestranza | Administrativo | Administrativo | Administrativo | — |
| `insumos` | Médico, Enfermero, Administrativo | Enfermero, Administrativo | Enfermero, Administrativo | Enfermero, Administrativo | — |
| `facturacion` | Administrativo | Administrativo | Administrativo | Administrativo | `liquidar`: Administrativo |

"—" significa que solo entra el `Administrador`.

**Si un recurso no está en la matriz, solo entra el `Administrador`.** Por eso, al sumar un recurso nuevo en `app.ts`, hay que agregarlo también en la matriz.

La matriz es el límite general. El router de cada módulo puede ser más estricto, pero no más permisivo: si la matriz dice que no, el pedido no llega al router.

En `/camas`, `camaRoutes.ts` repite estas reglas y además separa las dos formas de modificar una cama (mover y cambiar el estado):

| Operación | Roles |
| :--- | :--- |
| `POST /camas` (crear) | Administrativo |
| `PUT /camas/:id/ubicacion` (mover) | Enfermero, Administrativo |
| `POST /camas/:id/asignaciones` (asignar paciente) | Médico, Enfermero |
| `PUT /camas/:id/estado` (liberar o bloquear) | Enfermero, Administrativo, Maestranza |
| `POST /camas/:id/limpieza` | Solo Administrador |

### Qué lleva el token
```json
{
  "email": "ana@hospital.com",
  "tokenVersion": 0,
  "iat": 1796012157,
  "exp": 1796015757,
  "aud": "hospital-web",
  "iss": "hospital-api",
  "sub": "id-del-usuario"
}
```

| Dato | Para qué sirve |
| :--- | :--- |
| `sub` (subject) | Id del usuario |
| `iss` (issuer) | Quién emitió el token. Solo se acepta `hospital-api` |
| `aud` (audience) | Para quién es el token. Solo se acepta `hospital-web` |
| `exp` | Vencimiento: 1 hora (`JWT_EXPIRES_IN`) |
| `tokenVersion` | Debe ser igual a la columna `token_version` del usuario. Si no coincide, el token está anulado |

- Solo se acepta el algoritmo `HS256`.
- **El token no lleva roles.** Se leen de la base en cada pedido, así que un cambio de rol en el backend vale al instante. El menú del frontend se actualiza en el siguiente inicio de sesión.
- `token_version` suma 1 cuando el usuario cierra sesión o es desactivado. Así, sus tokens anteriores dejan de coincidir.
- El backend no arranca si `JWT_SECRET` falta, tiene menos de 32 caracteres o es un valor de ejemplo conocido.

### Límites conocidos
- Los streams en tiempo real (SSE) revisan la sesión al conectarse. Si se desactiva al usuario, un stream ya abierto sigue hasta que se corta o vence el token (como máximo 30 minutos con la configuración por defecto).
- El límite de intentos de login es por IP y se guarda en memoria: se reinicia junto con el servidor.

---

## ⚠️ Códigos de Respuesta y Errores

| Código | Cuándo ocurre |
| :---: | :--- |
| `200` / `201` | Operación exitosa |
| `400` | Datos inválidos, campos vacíos, contraseña débil o intento de eliminar un rol esencial del hospital |
| `401` | Credenciales inválidas, token ausente, inválido o vencido, o sesión anulada (*"La sesión ya no es válida"*) |
| `403` | Login de un usuario inactivo, o usuario sin un rol permitido para esa operación |
| `404` | Usuario o rol no encontrado |
| `409` | Email de usuario duplicado, nombre de rol duplicado o rol con usuarios asignados al intentar eliminar |
| `429` | Demasiados intentos de login fallidos o demasiados pedidos desde la misma IP |
