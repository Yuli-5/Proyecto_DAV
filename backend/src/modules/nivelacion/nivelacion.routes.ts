// Rutas de nivelacion (prueba de nivel)
import { Router } from 'express';
import { autenticar } from '../../shared/auth.js';
import * as controller from './nivelacion.controller.js';

const router = Router();

router.post('/pruebas-nivel', autenticar, controller.iniciarPrueba);
router.post('/pruebas-nivel/:pruebaId/respuestas', autenticar, controller.enviarRespuestas);

export default router;