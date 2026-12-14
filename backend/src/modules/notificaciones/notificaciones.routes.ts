// Rutas de notificaciones: cualquier usuario con sesión ve solo las suyas
import { Router } from 'express';
import { autenticar } from '../../shared/auth.js';
import * as controller from './notificaciones.controller.js';

const router = Router();

router.get('/notificaciones', autenticar, controller.listar);
router.post('/notificaciones/leer-todas', autenticar, controller.leerTodas);
router.patch('/notificaciones/:notificacionId', autenticar, controller.marcar);

export default router;
