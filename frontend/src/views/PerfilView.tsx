// Mi perfil (Integrante 1): estadísticas del estudiante, editar datos y cambiar la contraseña
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Card, Input } from '../components/ui';
import type { Perfil } from '../tipos';

type Props = { usuario: Perfil; alActualizar: (usuario: Perfil) => void };

const NOMBRE_ROL = { estudiante: 'Estudiante', docente: 'Docente', administrador: 'Administrador' };

const mensajeDe = (err: unknown) => (err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.');

export default function PerfilView({ usuario, alActualizar }: Props) {
  return (
    <div className="vista">
      <div className="vista-encabezado">
        <h1>Mi perfil</h1>
        <p className="texto-suave">
          {NOMBRE_ROL[usuario.rol]} · {usuario.correo}
        </p>
      </div>

      {usuario.rol === 'estudiante' && <Estadisticas usuario={usuario} />}

      <div className="rejilla-2">
        <EditarDatos usuario={usuario} alActualizar={alActualizar} />
        <CambiarContrasena />
      </div>
    </div>
  );
}

// Estadísticas del estudiante en una lista sencilla
function Estadisticas({ usuario }: { usuario: Perfil }) {
  const datos = [
    ['Nivel MCER', usuario.nivelMCER ?? 'Sin prueba de nivel'],
    ['Nivel de jugador', usuario.nivelJugador ?? 1],
    ['XP', usuario.xp ?? 0],
    ['Monedas', usuario.monedas ?? 0],
    ['Racha actual', `${usuario.rachaActual ?? 0} días`],
    ['Mejor racha', `${usuario.mejorRacha ?? 0} días`],
    ['Capítulos aprobados', usuario.capitulosCompletados ?? 0],
    ['Insignias', usuario.insigniasObtenidas ?? 0]
  ];
  return (
    <Card titulo="Mis estadísticas">
      <dl className="estadisticas">
        {datos.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="estadistica">
            <dt>{etiqueta}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function EditarDatos({ usuario, alActualizar }: { usuario: Perfil; alActualizar: (u: Perfil) => void }) {
  const [nombre, setNombre] = useState(usuario.nombre);
  const [institucion, setInstitucion] = useState(usuario.institucion ?? '');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    setGuardando(true);
    try {
      const body: Record<string, string> = { nombre };
      if (usuario.rol === 'docente') body.institucion = institucion;
      alActualizar(await api<Perfil>('/usuarios/me', { method: 'PATCH', body }));
      setMensaje({ tipo: 'exito', texto: 'Datos guardados.' });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDe(err) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card titulo="Mis datos">
      <form className="formulario" onSubmit={guardar}>
        {mensaje && <Alert tipo={mensaje.tipo}>{mensaje.texto}</Alert>}
        <Input etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
        {usuario.rol === 'docente' && (
          <Input etiqueta="Institución" value={institucion} onChange={(e) => setInstitucion(e.target.value)} />
        )}
        <Button type="submit" cargando={guardando}>
          Guardar cambios
        </Button>
      </form>
    </Card>
  );
}

function CambiarContrasena() {
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);

  async function cambiar(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    if (nueva.length < 8) return setMensaje({ tipo: 'error', texto: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    if (nueva !== confirmacion) return setMensaje({ tipo: 'error', texto: 'Las contraseñas nuevas no coinciden.' });

    setGuardando(true);
    try {
      await api('/usuarios/me/contrasena', { method: 'PUT', body: { contrasenaActual: actual, nuevaContrasena: nueva } });
      setActual('');
      setNueva('');
      setConfirmacion('');
      setMensaje({ tipo: 'exito', texto: 'Contraseña actualizada. Cerramos tu sesión en los demás dispositivos.' });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDe(err) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card titulo="Cambiar contraseña">
      <form className="formulario" onSubmit={cambiar} noValidate>
        {mensaje && <Alert tipo={mensaje.tipo}>{mensaje.texto}</Alert>}
        <Input
          etiqueta="Contraseña actual"
          type="password"
          value={actual}
          onChange={(e) => setActual(e.target.value)}
          autoComplete="current-password"
        />
        <Input
          etiqueta="Nueva contraseña"
          type="password"
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres"
        />
        <Input
          etiqueta="Confirmar nueva contraseña"
          type="password"
          value={confirmacion}
          onChange={(e) => setConfirmacion(e.target.value)}
          autoComplete="new-password"
        />
        <Button type="submit" variante="secundario" cargando={guardando}>
          Cambiar contraseña
        </Button>
      </form>
    </Card>
  );
}
