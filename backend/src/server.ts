// Arranca el servidor: espera a la base, crea los usuarios semilla y escucha en el puerto
import 'dotenv/config';
import { app } from './app.js';
import { pool } from './db.js';
import { crearUsuariosSemilla } from './bootstrap/usuariosSemilla.js';
import { crearDatosDemo } from './bootstrap/datosDemo.js';

const INTENTOS = 15;
const ESPERA_MS = 2000;

// En docker compose el backend arranca antes de que PostgreSQL acepte conexiones
async function esperarBaseDeDatos() {
  for (let intento = 1; intento <= INTENTOS; intento++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch {
      console.log(`Esperando a la base de datos (intento ${intento} de ${INTENTOS})...`);
      await new Promise((resolver) => setTimeout(resolver, ESPERA_MS));
    }
  }
  throw new Error('La base de datos no respondió.');
}

async function iniciar() {
  await esperarBaseDeDatos();
  await crearUsuariosSemilla();
  // Si falla (por ejemplo, dos réplicas a la vez en k8s), el servidor arranca igual
  await crearDatosDemo().catch((error) => console.error('No se pudieron crear los datos demo:', error));

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => console.log(`API en http://localhost:${port}`));
}

iniciar().catch((error) => {
  console.error('No se pudo iniciar el servidor:', error);
  process.exit(1);
});
