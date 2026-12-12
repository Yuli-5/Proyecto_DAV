// Crea las cuentas de prueba al arrancar, si todavía no existen.
// El administrador solo se puede crear así, porque /auth/registro no permite ese rol.
import bcrypt from 'bcryptjs';
import { crearUsuario, existeCorreo } from '../modules/autenticacion.js';
import type { Rol } from '../shared/auth.js';

const USUARIOS_SEMILLA: { nombre: string; correo: string; contrasena: string; rol: Rol }[] = [
  { nombre: 'Estudiante Demo', correo: 'estudiante@linguarena.app', contrasena: 'Estudiante123!', rol: 'estudiante' },
  { nombre: 'Docente Demo', correo: 'docente@linguarena.app', contrasena: 'Docente123!', rol: 'docente' },
  { nombre: 'Administrador', correo: 'admin@linguarena.app', contrasena: 'Admin123!', rol: 'administrador' },
];

export async function crearUsuariosSemilla() {
  for (const u of USUARIOS_SEMILLA) {
    if (await existeCorreo(u.correo)) continue;

    try {
      await crearUsuario({
        nombre: u.nombre,
        correo: u.correo,
        contrasenaHash: await bcrypt.hash(u.contrasena, 10),
        rol: u.rol,
      });
      console.log(`Usuario semilla creado: ${u.correo}`);
    } catch (error) {
      // Con 2 réplicas en k8s, la otra pudo crearlo al mismo tiempo: no es un error
      if ((error as { code?: string }).code === '23505') continue;
      throw error;
    }
  }
}
