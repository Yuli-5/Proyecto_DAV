// Campana de la barra (Integrante 4): contador de avisos sin leer y lista desplegable
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import type { Navegar } from '../tipos';
import { formatoFecha } from '../tiposGrupos';
import type { ListaNotificaciones, Notificacion } from '../tiposNotificaciones';
import './campana.css';

const REVISAR_CADA_MS = 30_000;

type Props = { navegar: Navegar };

export default function CampanaNotificaciones({ navegar }: Props) {
  const [abierta, setAbierta] = useState(false);
  const [avisos, setAvisos] = useState<Notificacion[]>([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const contenedor = useRef<HTMLDivElement>(null);

  const cargar = useCallback(async () => {
    try {
      const lista = await api<ListaNotificaciones>('/notificaciones?limite=20');
      setAvisos(lista.datos);
      setNoLeidas(lista.noLeidas);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.mensajeCompleto() : 'No se pudieron cargar los avisos.');
    } finally {
      setCargando(false);
    }
  }, []);

  // Carga al entrar y revisa cada 30 segundos, sin gastar peticiones si la pestaña está oculta
  useEffect(() => {
    cargar();
    const reloj = setInterval(() => {
      if (!document.hidden) cargar();
    }, REVISAR_CADA_MS);
    return () => clearInterval(reloj);
  }, [cargar]);

  // Se cierra al pulsar fuera o con Escape
  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: MouseEvent) => {
      if (!contenedor.current?.contains(e.target as Node)) setAbierta(false);
    };
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setAbierta(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', escape);
    };
  }, [abierta]);

  function alternar() {
    if (!abierta) cargar();
    setAbierta(!abierta);
  }

  async function abrirAviso(aviso: Notificacion) {
    setAbierta(false);
    if (!aviso.leida) {
      // Se marca al instante y, si falla, se vuelve a pedir la lista real
      setAvisos((lista) => lista.map((a) => (a.id === aviso.id ? { ...a, leida: true } : a)));
      setNoLeidas((n) => Math.max(0, n - 1));
      api(`/notificaciones/${aviso.id}`, { method: 'PATCH', body: { leida: true } }).catch(cargar);
    }
    if (aviso.tipo === 'asignacion_nueva' && aviso.datos.grupoId) navegar('detalleGrupo', { grupoId: aviso.datos.grupoId });
  }

  async function leerTodas() {
    try {
      await api('/notificaciones/leer-todas', { method: 'POST' });
      setAvisos((lista) => lista.map((a) => ({ ...a, leida: true })));
      setNoLeidas(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.mensajeCompleto() : 'No se pudieron marcar los avisos.');
    }
  }

  return (
    <div className="campana" ref={contenedor}>
      <button
        type="button"
        className="campana-boton"
        onClick={alternar}
        aria-label={noLeidas ? `Notificaciones, ${noLeidas} sin leer` : 'Notificaciones'}
        aria-expanded={abierta}
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {noLeidas > 0 && <span className="campana-contador">{noLeidas > 99 ? '99+' : noLeidas}</span>}
      </button>

      {abierta && (
        <div className="campana-panel" role="dialog" aria-label="Notificaciones">
          <div className="campana-encabezado">
            <strong>Notificaciones</strong>
            <button type="button" className="btn-enlace" onClick={leerTodas} disabled={noLeidas === 0}>
              Marcar todas como leídas
            </button>
          </div>

          {cargando && <p className="campana-vacio">Cargando avisos...</p>}
          {error && <p className="campana-vacio campana-error">{error}</p>}
          {!cargando && !error && avisos.length === 0 && <p className="campana-vacio">No tienes notificaciones.</p>}

          <ul className="campana-lista">
            {avisos.map((a) => (
              <li key={a.id}>
                <button type="button" className={`campana-aviso ${a.leida ? '' : 'campana-aviso-nuevo'}`} onClick={() => abrirAviso(a)}>
                  <strong>{a.titulo}</strong>
                  {a.mensaje && <span>{a.mensaje}</span>}
                  {a.datos.fechaLimite && <span className="campana-fecha">Entrega: {formatoFecha(a.datos.fechaLimite)}</span>}
                  <span className="campana-fecha">{formatoFecha(a.creadaEn)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
