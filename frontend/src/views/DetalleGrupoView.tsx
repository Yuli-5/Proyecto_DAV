// Detalle del grupo (Integrante 4): asignaciones y, para el docente, formulario para asignar un capítulo
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Card, Select } from '../components/ui';
import type { Navegar, Perfil } from '../tipos';
import {
  formatoFecha,
  type Asignacion,
  type CapituloResumen,
  type Grupo,
  type ListaAsignaciones,
  type ListaGrupos,
  type StorylineResumen,
} from '../tiposGrupos';

type Props = { navegar: Navegar; grupoId: string; usuario: Perfil };

const mensajeDe = (err: unknown) => (err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.');

export default function DetalleGrupoView({ navegar, grupoId, usuario }: Props) {
  const esDocente = usuario.rol === 'docente';
  const [grupo, setGrupo] = useState<Grupo | null>(null);
  const [asignaciones, setAsignaciones] = useState<Asignacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      // No hay GET /grupos/{id}: el grupo se busca en la lista del usuario
      const [grupos, lista] = await Promise.all([
        api<ListaGrupos>('/grupos?limite=100'),
        api<ListaAsignaciones>(`/grupos/${grupoId}/asignaciones?limite=100`),
      ]);
      setGrupo(grupos.datos.find((g) => g.id === grupoId) ?? null);
      setAsignaciones(lista.datos);
      setError(null);
    } catch (err) {
      setError(mensajeDe(err));
    } finally {
      setCargando(false);
    }
  }, [grupoId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const volver = () => navegar(esDocente ? 'misGrupos' : 'unirseGrupo');

  if (cargando) return <p className="cargando">Cargando grupo...</p>;
  // Si el grupo no está en la lista del usuario (ya no existe o no es suyo), se avisa en vez de mostrar un grupo vacío
  const mensajeError = error ?? (grupo ? null : 'No se encontró el grupo. Puede que ya no exista o que no pertenezca a tu cuenta.');
  if (mensajeError)
    return (
      <div className="vista">
        <Alert tipo="error">{mensajeError}</Alert>
        <div>
          <Button variante="secundario" onClick={volver}>
            Volver
          </Button>
        </div>
      </div>
    );

  return (
    <div className="vista">
      <div className="vista-encabezado">
        <button type="button" className="btn-enlace" onClick={volver}>
          ← Volver
        </button>
        <h1>{grupo!.nombre}</h1>
        <p className="texto-suave">
          {grupo!.seccion ? `Sección ${grupo!.seccion} · ` : ''}
          {grupo!.totalEstudiantes} {grupo!.totalEstudiantes === 1 ? 'estudiante' : 'estudiantes'}
          {esDocente && grupo!.codigoInvitacion && (
            <>
              {' · '}Código: <code>{grupo!.codigoInvitacion}</code>
            </>
          )}
        </p>
        {esDocente && (
          <div className="acciones-fila">
            <Button variante="secundario" onClick={() => navegar('progresoGrupo', { grupoId })}>
              Ver progreso del grupo
            </Button>
          </div>
        )}
      </div>

      <div className={esDocente ? 'rejilla-2' : undefined}>
        <Card titulo="Capítulos asignados">
          {asignaciones.length === 0 && (
            <p className="texto-suave">
              {esDocente ? 'Aún no has asignado capítulos a este grupo.' : 'Tu docente aún no ha asignado capítulos.'}
            </p>
          )}
          <ul className="lista-grupos">
            {asignaciones.map((a) => (
              <li key={a.id} className="grupo-item">
                <div className="grupo-info">
                  <strong>
                    {a.capitulo ? `Cap. ${a.capitulo.numero}: ${a.capitulo.titulo}` : 'Capítulo'}
                  </strong>
                  {a.capitulo && <span className="texto-suave">{a.capitulo.storylineTitulo}</span>}
                  <span className={Date.parse(a.fechaLimite) < Date.now() ? 'fecha-vencida' : 'texto-suave'}>
                    Entrega: {formatoFecha(a.fechaLimite)}
                  </span>
                </div>
                {!esDocente && a.capitulo && (
                  <Button
                    variante="secundario"
                    onClick={() => navegar('storyline', { storylineId: a.capitulo!.storylineId })}
                  >
                    Ir a la storyline
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>

        {esDocente && <AsignarCapitulo grupoId={grupoId} alAsignar={cargar} />}
      </div>
    </div>
  );
}

// Formulario del docente: storyline → capítulo → fecha de entrega
function AsignarCapitulo({ grupoId, alAsignar }: { grupoId: string; alAsignar: () => void }) {
  const [storylines, setStorylines] = useState<StorylineResumen[]>([]);
  const [capitulos, setCapitulos] = useState<CapituloResumen[]>([]);
  const [storylineId, setStorylineId] = useState('');
  const [capituloId, setCapituloId] = useState('');
  const [fecha, setFecha] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);

  // Solo hay storylines publicadas en el catálogo (RN-09)
  useEffect(() => {
    api<{ datos: StorylineResumen[] }>('/storylines?limite=100')
      .then((r) => {
        setStorylines(r.datos);
        if (r.datos[0]) setStorylineId(r.datos[0].id);
      })
      .catch((err) => setMensaje({ tipo: 'error', texto: mensajeDe(err) }));
  }, []);

  useEffect(() => {
    if (!storylineId) return;
    api<{ capitulos: CapituloResumen[] }>(`/storylines/${storylineId}`)
      .then((r) => {
        setCapitulos(r.capitulos);
        setCapituloId(r.capitulos[0]?.id ?? '');
      })
      .catch((err) => setMensaje({ tipo: 'error', texto: mensajeDe(err) }));
  }, [storylineId]);

  async function asignar(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    setGuardando(true);
    try {
      // datetime-local da la hora del navegador sin zona; se manda con zona (ISO UTC)
      await api(`/grupos/${grupoId}/asignaciones`, {
        method: 'POST',
        body: { capituloId, fechaLimite: new Date(fecha).toISOString() },
      });
      setMensaje({ tipo: 'exito', texto: 'Capítulo asignado.' });
      setFecha('');
      alAsignar();
    } catch (err) {
      // 409: ya estaba asignado · 404: capítulo no publicado
      setMensaje({ tipo: 'error', texto: mensajeDe(err) });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Card titulo="Asignar un capítulo">
      {storylines.length === 0 ? (
        <p className="texto-suave">No hay storylines publicadas para asignar.</p>
      ) : (
        <form className="formulario" onSubmit={asignar}>
          <Select
            etiqueta="Storyline"
            value={storylineId}
            onChange={(e) => setStorylineId(e.target.value)}
            opciones={storylines.map((s) => ({ valor: s.id, texto: `${s.titulo} (${s.nivelMCER})` }))}
          />
          <Select
            etiqueta="Capítulo"
            value={capituloId}
            onChange={(e) => setCapituloId(e.target.value)}
            opciones={capitulos.map((c) => ({ valor: c.id, texto: `${c.numero}. ${c.titulo}` }))}
          />
          <div className="campo">
            <label htmlFor="fecha-limite">Fecha de entrega</label>
            <input
              id="fecha-limite"
              type="datetime-local"
              value={fecha}
              min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)}
              onChange={(e) => setFecha(e.target.value)}
              required
            />
          </div>
          {mensaje && <Alert tipo={mensaje.tipo}>{mensaje.texto}</Alert>}
          <Button type="submit" cargando={guardando} disabled={!capituloId || !fecha}>
            Asignar
          </Button>
        </form>
      )}
    </Card>
  );
}
