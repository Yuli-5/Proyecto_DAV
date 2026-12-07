import { Router } from 'express';
import { autenticar, requireRol } from '../../shared/auth.js';
import * as controller from './progreso.controller.js';

const router = Router();
const estudiante = [autenticar, requireRol('estudiante')];

router.get('/storylines/:storylineId', ...estudiante, controller.obtenerStoryline);
router.get('/capitulos/:capituloId', ...estudiante, controller.obtenerCapitulo);

router.post('/capitulos/:capituloId/inicio', ...estudiante, controller.iniciarCapitulo);
router.post('/actividades/:actividadId/intentos', ...estudiante, controller.responderActividad);
router.post('/capitulos/:capituloId/finalizacion', ...estudiante, controller.finalizarCapitulo);

export default router;