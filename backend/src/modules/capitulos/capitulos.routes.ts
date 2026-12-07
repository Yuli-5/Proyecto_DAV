// Rutas de capitulos (storylines, capítulos y carga de contenido)
import { Router } from 'express';
import { autenticar, requireRol } from '../../shared/auth.js';
import * as controller from './capitulos.controller.js';

const router = Router();

// Estudiante (y consulta para docente/admin)
router.get('/storylines', autenticar, controller.listarStorylines);
router.get('/storylines/:storylineId', autenticar, controller.obtenerStoryline);
router.get('/capitulos/:capituloId', autenticar, controller.obtenerCapitulo);

// Carga de contenido: solo el administrador (RF-30)
router.post('/admin/storylines', autenticar, requireRol('administrador'), controller.crearStoryline);
router.patch('/admin/storylines/:storylineId', autenticar, requireRol('administrador'), controller.actualizarStoryline);

export default router;