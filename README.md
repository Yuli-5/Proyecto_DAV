# LinguArena

Aplicación web gamificada para aprender un idioma a través de historias (*storylines*). El estudiante avanza capítulo por capítulo, gana XP, monedas, estrellas e insignias y mantiene una racha diaria. El docente crea grupos de clase, asigna capítulos y ve el progreso de sus estudiantes. El administrador carga y publica las *storylines*.

Proyecto del **Equipo 2**, curso **1785 Desarrollo de Aplicaciones de Vanguardia**.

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

---

## Arquitectura

Aplicación web que se comunica con una API REST sobre PostgreSQL.

| Componente | Tecnología | Puerto |
| :--- | :--- | :--- |
| Base de datos | PostgreSQL 15 | `5433` (host) → `5432` (contenedor) |
| API REST | Node.js, Express, TypeScript, `pg` | `3000` |
| App web | React 18 + Vite + TypeScript | `5173` |

El backend está dividido en módulos según el diagrama de componentes (`autenticacion`, `usuarios`, `capitulos`, `nivelacion`, `progreso`, `gamificacion`, `grupos`, además de notificaciones simples y `health`). Todas las rutas están bajo `/api/v1`. La autenticación usa **JWT** (token de acceso de 1 hora y token de renovación de 30 días) y control de permisos por rol (`estudiante`, `docente`, `administrador`).

---

## Estructura del repositorio

```text
.
├── backend/
│   ├── src/
│   │   ├── modules/      # Módulos por responsabilidad
│   │   ├── shared/       # Autenticación, errores y utilidades compartidas
│   │   ├── bootstrap/    # Usuarios semilla
│   │   ├── app.ts
│   │   └── server.ts
│   ├── endpoints.yaml    # Especificación OpenAPI 3 (servida en /api-docs)
│   └── Dockerfile
├── frontend/
│   └── src/
│       ├── views/        # Una vista por archivo
│       ├── components/
│       ├── api.ts
│       └── App.tsx
├── database/
│   └── init.sql          # Tablas y datos iniciales (por secciones)
├── k8s/                  # Manifiestos de Kubernetes
├── Diagramas/            # Casos de uso, actividad, secuencia, clases y componentes
├── docker-compose.yml
└── README.md
```

---

## Requisitos

- **Docker** (Docker Desktop o Rancher Desktop).
- **Para Kubernetes:** Rancher Desktop con Kubernetes activado, o cualquier clúster con `kubectl`.

---

## Correr con Docker Compose

1. Clonar el repositorio y entrar a la carpeta:

```bash
git clone [https://github.com/Yuli-5/Proyecto_DAV.git](https://github.com/Yuli-5/Proyecto_DAV.git)
cd Proyecto_DAV
```

2. Crear el archivo `backend/.env` a partir de la plantilla:

- **Linux / macOS / Git Bash:**
```bash
cp backend/.env.example backend/.env
```
- **Windows (PowerShell):**
```powershell
Copy-Item backend\.env.example backend\.env
```

3. Construir y levantar los contenedores:

```bash
docker compose up --build
```

4. Verificar los servicios activos:

| Servicio | URL |
| :--- | :--- |
| App web | http://localhost:5173 |
| API REST (`health`) | http://localhost:3000/api/v1/health |
| Documentación de la API (Swagger) | http://localhost:3000/api-docs |

5. Para reiniciar la base de datos desde cero (borrando el volumen y ejecutando `database/init.sql` nuevamente):

```bash
docker compose down -v
docker compose up --build
```

---

## Correr en Kubernetes

Los manifiestos están en `k8s/` y usan las imágenes publicadas en Docker Hub.

| Archivo | Qué crea |
| :--- | :--- |
| `namespace.yaml` | Namespace `linguarena` |
| `configmap.yaml` | Variables que no son secretas (`DB_HOST`, `DB_PORT`, `PORT`, `APP_URL`) |
| `secret.yaml` | `JWT_SECRET` y la contraseña de la base (el repo trae solo un ejemplo) |
| `postgres.yaml` | PVC, Deployment y Service `db` |
| `backend.yaml` | Deployment de 2 réplicas con *readiness probe* en `/api/v1/health` y Service `backend` |
| `frontend.yaml` | Deployment y Service `NodePort` |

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

| Qué | URL |
| :--- | :--- |
| App web | http://localhost:30173 |
| API | http://localhost:30000/api/v1 |

Para borrar todo:

```bash
kubectl delete namespace linguarena
```

---

## Cuentas de prueba

Se crean al arrancar el backend si todavía no existen.

| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| Estudiante | `estudiante@linguarena.app` | `Estudiante123!` |
| Docente | `docente@linguarena.app` | `Docente123!` |
| Administrador | `admin@linguarena.app` | `Admin123!` |

El administrador solo existe como cuenta semilla, porque el registro no permite ese rol.

---

## Variables de entorno

### `backend/.env`

| Variable | Ejemplo | Para qué |
| :--- | :--- | :--- |
| `PORT` | `3000` | Puerto de la API |
| `DB_HOST` | `localhost` | Host de PostgreSQL (`db` dentro de Docker y k8s) |
| `DB_PORT` | `5433` | Puerto de PostgreSQL (`5432` dentro de Docker y k8s) |
| `DB_USER` | `postgres` | Usuario de la base |
| `DB_PASSWORD` | `1234` | Contraseña de la base |
| `DB_NAME` | `linguarena` | Nombre de la base |
| `JWT_SECRET` | `cambia-esto` | Firma de los tokens |
| `APP_URL` | `http://localhost:5173` | Base del enlace de recuperación de contraseña |

### `frontend` (solo en Docker y k8s)

- `API_TARGET=http://backend:3000`, para que Vite redirija `/api` al backend.

---

## API

La especificación completa está en `backend/endpoints.yaml` (OpenAPI 3) y se puede probar en http://localhost:3000/api-docs.

Todos los errores responden con el mismo formato:

```json
{
  "codigo": "NO_ENCONTRADO",
  "mensaje": "El usuario no existe.",
  "detalles": []
}
```

### Endpoints de la entrega final

| Método | Ruta | Qué hace | Rol |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/recuperar-contrasena` | Genera un enlace para restablecer la contraseña | Público |
| `POST` | `/auth/restablecer-contrasena` | Cambia la contraseña con el token del enlace y cierra todas las sesiones | Público |
| `GET` | `/usuarios/me` | También devuelve `capitulosCompletados` e `insigniasObtenidas` del estudiante | Usuario |
| `GET` | `/notificaciones` | Lista las notificaciones del usuario | Autenticado |
| `PATCH` | `/notificaciones/{notificacionId}` | Marca una notificación como leída | Autenticado |
| `POST` | `/notificaciones/leer-todas` | Marca todas las notificaciones como leídas | Autenticado |

---

## Funcionalidades de la entrega final

### Recuperar contraseña

1. En el login, el usuario toca **¿Olvidaste tu contraseña?** y escribe su correo.
2. La API siempre responde que recibió la solicitud, exista o no la cuenta, para no revelar qué correos están registrados.
3. Si la cuenta existe, el backend genera un enlace `APP_URL/?restablecer=<token>` y lo escribe en su consola (versión simple, sin envío de correo). El token es de un solo uso y vence en 30 minutos. En la base solo se guarda su hash.
4. El enlace abre la pantalla para poner la contraseña nueva (mínimo 8 caracteres).
5. Al cambiarla, el token queda usado y se cierran todas las sesiones abiertas del usuario.

Para ver el enlace: `docker compose logs backend` (con Docker Compose) o `kubectl logs -l app=backend -n linguarena` (con Kubernetes).

---

## Imágenes en Docker Hub

| Imagen | Tag | link |
| :--- | :--- | :--- |
| `<usuario-dockerhub>/linguarena-backend` | `v2` |  `https://hub.docker.com/repository/docker/hrivera2004/linguarena-backend/general` |
| `<usuario-dockerhub>/linguarena-frontend` | `v2` | `https://hub.docker.com/repository/docker/hrivera2004/linguarena-frontend` |

Para volver a construirlas y subirlas:

```bash
docker build -t <usuario-dockerhub>/linguarena-backend:v2 ./backend
docker build -t <usuario-dockerhub>/linguarena-frontend:v2 ./frontend
docker push <usuario-dockerhub>/linguarena-backend:v2
docker push <usuario-dockerhub>/linguarena-frontend:v2
```
---
