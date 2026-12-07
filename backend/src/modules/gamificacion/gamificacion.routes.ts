import { Router } from 'express';
import { autenticar, requireRol } from '../../shared/auth.js';
import * as controller from './gamificacion.controller.js';

const router = Router();
const estudiante = [autenticar, requireRol('estudiante')];

router.post('/actividades/:actividadId/pista', ...estudiante, controller.pedirPista);
router.get('/usuarios/me/insignias', ...estudiante, controller.misInsignias);
router.get('/insignias', autenticar, controller.listarInsignias); // catálogo para "Mis insignias"

export default router;