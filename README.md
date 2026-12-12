
# LinguArena

App gamificada para aprender un idioma a través de historias (storylines). El estudiante avanza capítulo por capítulo, gana XP, monedas, estrellas e insignias y mantiene una racha diaria. El docente crea grupos de clase, asigna capítulos y ve el progreso de sus estudiantes. El administrador carga y publica las storylines.

Proyecto del Equipo 2, curso 1266 Desarrollo de Aplicaciones (UNITEC).

## Contenido

- [Arquitectura](#arquitectura)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Requisitos](#requisitos)
- [Correr con Docker Compose](#correr-con-docker-compose)
- [Correr en Kubernetes](#correr-en-kubernetes)
- [Cuentas de prueba](#cuentas-de-prueba)
- [Variables de entorno](#variables-de-entorno)
- [API](#api)
- [Funcionalidades de la entrega final](#funcionalidades-de-la-entrega-final)
- [Imágenes en Docker Hub](#imágenes-en-docker-hub)
- [Equipo y reparto](#equipo-y-reparto)

## Arquitectura

Una app web que habla con una API REST.

| Componente    | Tecnología                        | Puerto              |
| ------------- | ---------------------------------- | ------------------- |
| Base de datos | PostgreSQL 15                      | 5433 (host) → 5432 |
| API REST      | Node.js, Express 5, TypeScript, pg | 3000                |
| App web       | React 18 + Vite                    | 5173                |

El backend está dividido en módulos según el diagrama de componentes: `autenticacion`, `usuarios`, `capitulos`, `nivelacion`, `progreso`, `gamificacion` y `grupos`. `autenticacion` y `usuarios` son archivos sueltos; los demás tienen sus archivos `routes`, `controller`, `service` y `repository`.

Todas las rutas están bajo `/api/v1`. La autenticación usa JWT (token de acceso de 1 hora y token de renovación de 30 días) y permisos por rol.

## Estructura del repositorio

```
.
├── backend/
│   ├── src/
│   │   ├── modules/        # un módulo por responsabilidad
│   │   ├── shared/         # auth, errores
│   │   ├── bootstrap/      # usuarios semilla
│   │   ├── app.ts
│   │   └── server.ts
│   ├── endpoints.yaml      # OpenAPI 3 (se sirve en /api-docs)
│   └── dockerfile
├── frontend/               # app web (Vite + React)
│   └── src/
│       ├── views/          # una vista por archivo
│       ├── components/
│       ├── api.ts
│       └── App.tsx
├── database/
│   └── init.sql            # tablas y datos iniciales, una sección por integrante
├── k8s/                    # manifiestos de Kubernetes
├── Diagramas/              # casos de uso, actividad, secuencia, clases, componentes
└── docker-compose.yml
```

## Requisitos

- Docker (Docker Desktop o Rancher Desktop)
- Para Kubernetes: Rancher Desktop con Kubernetes activado, o cualquier clúster con `kubectl`

## Correr con Docker Compose

1. Clonar el repositorio:

   ```bash
   git clone https://github.com/Yuli-5/Proyecto_DAV.git
   cd Proyecto_DAV
   ```
2. Crear el archivo de variables del backend a partir del ejemplo:

   ```bash
   cp backend/.env.example backend/.env
   ```
3. Levantar todo:

   ```bash
   docker compose up --build
   ```
4. Abrir:

   | Qué                     | URL                                 |
   | ------------------------ | ----------------------------------- |
   | App web                  | http://localhost:5173               |
   | API                      | http://localhost:3000/api/v1/health |
   | Documentación de la API | http://localhost:3000/api-docs      |

La base de datos se crea con `database/init.sql` la primera vez. Para empezar de cero:

```bash
docker compose down -v
docker compose up --build
```

## Correr en Kubernetes

Los manifiestos están en `k8s/` y usan las imágenes publicadas en Docker Hub.

| Archivo            | Qué crea                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `namespace.yaml` | Namespace `linguarena`                                                                  |
| `configmap.yaml` | Variables que no son secretas (`DB_HOST`, `DB_PORT`, `PORT`, `APP_URL`)           |
| `secret.yaml`    | `JWT_SECRET` y la contraseña de la base (el repo trae solo un ejemplo)                 |
| `postgres.yaml`  | PVC, Deployment y Service `db`                                                          |
| `backend.yaml`   | Deployment de 2 réplicas con readiness probe en `/api/v1/health` y Service `backend` |
| `frontend.yaml`  | Deployment y Service NodePort                                                             |

Pasos (con Rancher Desktop):

```bash
kubectl config use-context rancher-desktop

kubectl apply -f k8s/namespace.yaml
kubectl create configmap init-sql --from-file=database/init.sql -n linguarena
kubectl apply -f k8s/

kubectl get pods -n linguarena
kubectl get svc -n linguarena
```

Cuando todos los pods estén en `Running`:

| Qué    | URL                           |
| ------- | ----------------------------- |
| App web | http://localhost:30173        |
| API     | http://localhost:30000/api/v1 |

Para borrar todo:

```bash
kubectl delete namespace linguarena
```

## Cuentas de prueba

Se crean al arrancar el backend si todavía no existen.

| Rol           | Correo                    | Contraseña    |
| ------------- | ------------------------- | -------------- |
| Estudiante    | estudiante@linguarena.app | Estudiante123! |
| Docente       | docente@linguarena.app    | Docente123!    |
| Administrador | admin@linguarena.app      | Admin123!      |

El administrador solo existe como cuenta semilla, porque el registro no permite ese rol.

## Variables de entorno

`backend/.env`:

| Variable        | Ejemplo                   | Para qué                                              |
| --------------- | ------------------------- | ------------------------------------------------------ |
| `PORT`        | `3000`                  | Puerto de la API                                       |
| `DB_HOST`     | `localhost`             | Host de PostgreSQL (`db` dentro de Docker y k8s)     |
| `DB_PORT`     | `5433`                  | Puerto de PostgreSQL (`5432` dentro de Docker y k8s) |
| `DB_USER`     | `postgres`              | Usuario de la base                                     |
| `DB_PASSWORD` | `1234`                  | Contraseña de la base                                 |
| `DB_NAME`     | `linguarena`            | Nombre de la base                                      |
| `JWT_SECRET`  | `cambia-esto`           | Firma de los tokens                                    |
| `APP_URL`     | `http://localhost:5173` | Base del enlace de recuperación de contraseña        |

`frontend` (solo en Docker y k8s): `API_TARGET=http://backend:3000`, para que Vite redirija `/api` al backend.

## API

La especificación completa está en `backend/endpoints.yaml` (OpenAPI 3) y se puede probar en http://localhost:3000/api-docs.

Todos los errores responden con el mismo formato:

```json
{ "codigo": "NO_ENCONTRADO", "mensaje": "El usuario no existe.", "detalles": [] }
```

### Endpoints nuevos de la entrega final

| Método | Ruta                             | Qué hace                                                                                | Rol      |
| ------- | -------------------------------- | ---------------------------------------------------------------------------------------- | -------- |
| POST    | `/auth/recuperar-contrasena`   | Genera un enlace para restablecer la contraseña                                         | Público |
| POST    | `/auth/restablecer-contrasena` | Cambia la contraseña con el token del enlace y cierra todas las sesiones                | Público |
| GET     | `/usuarios/me`                 | Ahora también devuelve `capitulosCompletados` e `insigniasObtenidas` del estudiante | Usuario  |

## Funcionalidades de la entrega final

### Recuperar contraseña

1. En el login, el usuario toca "¿Olvidaste tu contraseña?" y escribe su correo.
2. La API siempre responde que recibió la solicitud, exista o no la cuenta, para no revelar qué correos están registrados.
3. Si la cuenta existe, el backend genera un enlace `APP_URL/?restablecer=<token>` y lo escribe en su consola (versión simple, sin envío de correo). El token es de un solo uso y vence en 30 minutos. En la base solo se guarda su hash.
4. El enlace abre la pantalla para poner la contraseña nueva (mínimo 8 caracteres).
5. Al cambiarla, el token queda usado y se cierran todas las sesiones abiertas del usuario.

Para ver el enlace: `docker compose logs backend` (con Docker Compose) o `kubectl logs -l app=backend -n linguarena` (con Kubernetes).

### Web adaptable al celular

Toda la app web se adapta a pantallas pequeñas (RNF-01): la barra y el menú se acomodan, el menú se desliza de lado y los formularios ocupan todo el ancho.

### Perfil completo (RF-24)

El perfil del estudiante muestra nivel MCER, nivel de jugador, XP, monedas, racha actual, mejor racha, capítulos aprobados e insignias.

### Fuera de alcance

La app móvil, las flashcards (RF-17), la tienda y los escudos (RF-23) y las notificaciones (RF-29) quedaron fuera de la entrega final.

## Imágenes en Docker Hub

| Imagen                                      | Tag    |
| ------------------------------------------- | ------ |
| `<usuario-dockerhub>/linguarena-backend`  | `v2` |
| `<usuario-dockerhub>/linguarena-frontend` | `v2` |

Para volver a construirlas y subirlas:

```bash
docker build -t <usuario-dockerhub>/linguarena-backend:v2 ./backend
docker build -t <usuario-dockerhub>/linguarena-frontend:v2 ./frontend
docker push <usuario-dockerhub>/linguarena-backend:v2
docker push <usuario-dockerhub>/linguarena-frontend:v2
```

## Equipo y reparto

| Integrante   | Avance anterior                                                                                             | Entrega final                                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Integrante 1 | Base del backend y del frontend, autenticación, usuarios y perfil, docker-compose, Dockerfiles e imágenes | Recuperar contraseña (backend y web), web adaptable al celular, perfil completo (RF-24), Kubernetes, imágenes v2 y README |
| Integrante 2 | Capítulos y storylines, prueba de nivel, catálogo                                                         | Pulir catálogo, storylines, prueba de nivel y carga de storylines                                                          |
| Integrante 3 | Progreso y gamificación: jugar capítulo, pistas, recompensas, insignias                                   | Pulir jugar capítulo, actividades, resultado e insignias                                                                   |
| Integrante 4 | Grupos, asignaciones, progreso del grupo, vistas del docente y del admin                                    | Pulir grupos, asignaciones y progreso; datos de demo; limpiar endpoints.yaml                                                |
