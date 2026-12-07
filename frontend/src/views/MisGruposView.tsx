// Mis grupos (Integrante 4, docente): lista de grupos, crear grupo y copiar el código de invitación
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Card, Input } from '../components/ui';
import type { Navegar } from '../tipos';
import type { Grupo, ListaGrupos } from '../tiposGrupos';

type Props = { navegar: Navegar };

const mensajeDe = (err: unknown) => (err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.');

export default function MisGruposView({ navegar }: Props) {
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const lista = await api<ListaGrupos>('/grupos?limite=100');
      setGrupos(lista.datos);
      setError(null);
    } catch (err) {
      setError(mensajeDe(err));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return (
    <div className="vista">
      <div className="vista-encabezado">
        <h1>Mis grupos</h1>
        <p className="texto-suave">Crea una sección de clase y comparte su código para que tus estudiantes se unan.</p>
      </div>

      <div className="rejilla-2">
        <CrearGrupo alCrear={cargar} />

        <Card titulo="Mis secciones">
          {cargando && <p className="texto-suave">Cargando grupos...</p>}
          {error && <Alert tipo="error">{error}</Alert>}
          {!cargando && !error && grupos.length === 0 && (
            <p className="texto-suave">Todavía no tienes grupos. Crea el primero con el formulario.</p>
          )}
          <ul className="lista-grupos">
            {grupos.map((g) => (
              <li key={g.id} className="grupo-item">
                <div className="grupo-info">
                  <strong>{g.nombre}</strong>
                  <span className="texto-suave">
                    {g.seccion ? `Sección ${g.seccion} · ` : ''}
                    {g.totalEstudiantes} {g.totalEstudiantes === 1 ? 'estudiante' : 'estudiantes'}
                  </span>
                  {g.codigoInvitacion && <CodigoInvitacion codigo={g.codigoInvitacion} />}
                </div>
                <Button variante="secundario" onClick={() => navegar('detalleGrupo', { grupoId: g.id })}>
                  Ver grupo
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function CrearGrupo({ alCrear }: { alCrear: () => void }) {
  const [nombre, setNombre] = useState('');
  const [seccion, setSeccion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);

  async function crear(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    setGuardando(true);
    try {
      const body: Record<string, string> = { nombre: nombre.trim() };
      if (seccion.trim()) body.seccion = seccion.trim();
      const grupo = await api<Grupo>('/grupos', { method: 'POST', body });
      setMensaje({ tipo: 'exito', texto: `Grupo creado. Código de invitación: ${grupo.codigoInvitacion}` });
      setNombre('');
      setSeccion('');
      alCrear();
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDe(err) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card titulo="Crear grupo">
      <form className="formulario" onSubmit={crear}>
        <Input etiqueta="Nombre del grupo" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} required />
        <Input etiqueta="Sección (opcional)" value={seccion} onChange={(e) => setSeccion(e.target.value)} maxLength={40} />
        {mensaje && <Alert tipo={mensaje.tipo}>{mensaje.texto}</Alert>}
        <Button type="submit" cargando={guardando}>
          Crear grupo
        </Button>
      </form>
    </Card>
  );
}

// Muestra el código y lo copia al portapapeles
function CodigoInvitacion({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Sin permiso para el portapapeles: el código sigue visible para copiarlo a mano
    }
  }

  return (
    <span className="codigo-invitacion">
      Código: <code>{codigo}</code>
      <button type="button" className="btn-enlace" onClick={copiar}>
        {copiado ? '¡Copiado!' : 'Copiar'}
      </button>
    </span>
  );
}
