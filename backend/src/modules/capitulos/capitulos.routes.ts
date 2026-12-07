// Rutas de capitulos (storylines, capítulos y carga de contenido)
import { Router } from 'express';
import { autenticar } from '../../shared/auth.js';
import * as controller from './capitulos.controller.js';

const router = Router();

router.get('/storylines', autenticar, controller.listarStorylines);
router.get('/storylines/:storylineId', autenticar, controller.obtenerStoryline);
router.get('/capitulos/:capituloId', autenticar, controller.obtenerCapitulo);

export default router;