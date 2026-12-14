// Crea y configura la app de Express (server.ts solo la arranca)
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { pool } from './db.js';
import { errorHandler, notFoundHandler } from './shared/errores.js';
import autenticacionRoutes from './modules/autenticacion.js';
import usuariosRoutes from './modules/usuarios.js';
import capitulosRoutes from './modules/capitulos/capitulos.routes.js';   
import nivelacionRoutes from './modules/nivelacion/nivelacion.routes.js';
import progresoRoutes from './modules/progreso/progreso.routes.js';
import gamificacionRoutes from './modules/gamificacion/gamificacion.routes.js';
import gruposRoutes from './modules/grupos/grupos.routes.js';
import notificacionesRoutes from './modules/notificaciones/notificaciones.routes.js';

export const app = express();

app.use(cors());
app.use(express.json());


// Documentación interactiva en http://localhost:3000/api-docs
const spec = YAML.parse(fs.readFileSync(path.join(__dirname, '..', 'endpoints.yaml'), 'utf8'));
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec));

// Para comprobar que la API y la base responden
app.get('/api/v1/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'OK' });
});

// Rutas de cada módulo
app.use('/api/v1', autenticacionRoutes);
app.use('/api/v1', usuariosRoutes);
app.use('/api/v1', capitulosRoutes);
app.use('/api/v1', nivelacionRoutes);
app.use('/api/v1', progresoRoutes); 
app.use('/api/v1', gamificacionRoutes); 
app.use('/api/v1', gruposRoutes);
app.use('/api/v1', notificacionesRoutes);

// Siempre al final
app.use(notFoundHandler);
app.use(errorHandler);
