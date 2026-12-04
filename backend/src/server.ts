import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import { pool } from './db.js';

const app = express();
app.use(cors());
app.use(express.json());

// Documentación interactiva en http://localhost:3000/docs
const spec = YAML.parse(fs.readFileSync(path.join(__dirname, '..', 'endpoints.yaml'), 'utf8'));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));

// Para comprobar que la API y la base responden
app.get('/api/v1/salud', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: 'No hay conexión con la base de datos' });
  }
});

//PATHS VAN AQUI

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`API en http://localhost:${port}`));