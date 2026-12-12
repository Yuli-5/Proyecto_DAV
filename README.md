# LinguArena
 
App web para aprender un idioma a través de historias. El estudiante avanza capítulo por capítulo resolviendo actividades, gana XP, monedas, estrellas e insignias y mantiene una racha diaria. El docente crea grupos, asigna capítulos y ve el progreso de sus estudiantes. El administrador carga y publica las historias.
 
## Qué tiene la app
 
- Registro, inicio de sesión y recuperación de contraseña
- Prueba de nivel (A1 a C2)
- Catálogo de historias y capítulos que se desbloquean al aprobar el anterior
- Actividades con corrección inmediata y pistas que cuestan monedas
- XP, nivel de jugador, monedas, racha diaria e insignias
- Perfil con estadísticas, edición de datos y cambio de contraseña
- Grupos con código de invitación, capítulos asignados con fecha límite y progreso del grupo para el docente
- Carga y publicación de historias para el administrador
 
## Tecnologías
 
| Parte | Tecnología | Puerto |
| --- | --- | --- |
| Base de datos | PostgreSQL 15 | 5433 en la PC → 5432 |
| API REST | Node.js, Express 5, TypeScript | 3000 |
| Web | React 18 + Vite | 5173 |
 
Todas las rutas de la API están bajo `/api/v1` y usan JWT (token de acceso de 1 hora y de renovación de 30 días) con permisos por rol.
 
## Estructura
 
```
.
├── backend/
│   ├── src/
│   │   ├── modules/        # autenticacion, usuarios, capitulos, nivelacion, progreso, gamificacion, grupos
│   │   ├── shared/         # auth y errores
│   │   ├── bootstrap/      # usuarios de prueba
│   │   ├── app.ts
│   │   └── server.ts
│   ├── endpoints.yaml      # documentación OpenAPI (se ve en /api-docs)
│   └── dockerfile
├── frontend/
│   └── src/
│       ├── views/          # una vista por archivo
│       ├── components/
│       ├── api.ts
│       └── App.tsx
├── database/
│   └── init.sql            # tablas y datos iniciales
├── k8s/
│   └── k8s.yaml            # despliegue en Kubernetes
├── Diagramas/
└── docker-compose.yml
```
 
## Correr con Docker Compose
 
```bash
git clone https://github.com/Yuli-5/Proyecto_DAV.git
cd Proyecto_DAV
cp backend/.env.example backend/.env
docker compose up --build
```
 
| Qué | URL |
| --- | --- |
| Web | http://localhost:5173 |
| API | http://localhost:3000/api/v1/health |
| Documentación de la API | http://localhost:3000/api-docs |
 
La base se crea con `database/init.sql` solo la primera vez. Para empezar de cero (por ejemplo, después de cambiar `init.sql`):
 
```bash
docker compose down -v
docker compose up --build
```
 
## Correr en Kubernetes
 
Todo está en `k8s/k8s.yaml` y usa las imágenes de Docker Hub. El `init.sql` entra con un ConfigMap aparte, `init-sql`, que se crea con un comando.
 
```bash
kubectl config use-context rancher-desktop
kubectl create namespace linguarena
kubectl create configmap init-sql --from-file=database/init.sql -n linguarena
kubectl apply -f k8s/k8s.yaml
kubectl get pods -n linguarena -w
```
 
| Qué | URL |
| --- | --- |
| Web | http://localhost:30173 |
| API | http://localhost:30000/api/v1 |
 
Para borrar todo:
 
```bash
kubectl delete namespace linguarena
```
 
### Problemas comunes
 
| Qué pasa | Qué hacer |
| --- | --- |
| `db` se queda en `ContainerCreating` | Falta el ConfigMap: `kubectl create configmap init-sql --from-file=database/init.sql -n linguarena` |
| `backend` en `CrashLoopBackOff` | Cuando `db` esté en `1/1`: `kubectl delete pod -l app=backend -n linguarena` |
| Ver los logs del backend | `kubectl logs -l app=backend -n linguarena --tail=30` |
| Ver por qué un pod no arranca | `kubectl describe pod <nombre> -n linguarena` (sección Events) |
 
## Imágenes en Docker Hub
 
```bash
docker build -t hrivera2004/linguarena-backend:v2 ./backend
docker build -t hrivera2004/linguarena-frontend:v2 ./frontend
docker push hrivera2004/linguarena-backend:v2
docker push hrivera2004/linguarena-frontend:v2
```
 
## Cuentas de prueba
 
Se crean al arrancar el backend si no existen.
 
| Rol | Correo | Contraseña |
| --- | --- | --- |
| Estudiante | estudiante@linguarena.app | Estudiante123! |
| Docente | docente@linguarena.app | Docente123! |
| Administrador | admin@linguarena.app | Admin123! |
 
## Recuperar contraseña
 
1. En el inicio de sesión, tocar "¿Olvidaste tu contraseña?" y escribir el correo.
2. El backend escribe el enlace en su consola: `docker compose logs backend` (o `kubectl logs -l app=backend -n linguarena`).
3. Abrir el enlace y poner la contraseña nueva. El enlace sirve una sola vez y vence en 30 minutos.
 
## Variables de entorno
 
`backend/.env`:
 
| Variable | Ejemplo | Para qué |
| --- | --- | --- |
| `PORT` | `3000` | Puerto de la API |
| `DB_HOST` | `localhost` | Host de PostgreSQL (`db` dentro de Docker y Kubernetes) |
| `DB_PORT` | `5433` | Puerto de PostgreSQL (`5432` dentro de Docker y Kubernetes) |
| `DB_USER` | `postgres` | Usuario de la base |
| `DB_PASSWORD` | `1234` | Contraseña de la base |
| `DB_NAME` | `linguarena` | Nombre de la base |
| `JWT_SECRET` | `cambia-esto` | Firma de los tokens |
| `APP_URL` | `http://localhost:5173` | Dirección de la web para el enlace de recuperación |
 
