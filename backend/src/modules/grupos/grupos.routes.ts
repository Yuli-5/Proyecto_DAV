// Rutas de grupos (grupos de clase, asignaciones y progreso grupal)
import { Router } from 'express';
import { autenticar, requireRol } from '../../shared/auth.js';
import * as controller from './grupos.controller.js';

const router = Router();

// Docente: crear grupos (RF-25)
router.post('/grupos', autenticar, requireRol('docente'), controller.crearGrupo);
// Docente (sus grupos) y estudiante (los grupos a los que se unió)
router.get('/grupos', autenticar, controller.listarGrupos);
// Estudiante: unirse con un código (RF-26)
router.post('/grupos/unirse', autenticar, requireRol('estudiante'), controller.unirse);

// Asignaciones: las crea el docente dueño; las ve el docente dueño y los estudiantes del grupo (RF-27)
router.post('/grupos/:grupoId/asignaciones', autenticar, requireRol('docente'), controller.asignarCapitulo);
router.get('/grupos/:grupoId/asignaciones', autenticar, controller.listarAsignaciones);

// Progreso: solo el docente dueño (RF-28, RN-08)
router.get('/grupos/:grupoId/progreso', autenticar, requireRol('docente'), controller.progresoDelGrupo);
router.get(
  '/grupos/:grupoId/estudiantes/:estudianteId/progreso',
  autenticar,
  requireRol('docente'),
  controller.progresoDeUnEstudiante,
);

export default router;
