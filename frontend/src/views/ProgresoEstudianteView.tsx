// Progreso individual (Integrante 4, docente): avance de un estudiante en cada asignación del grupo
import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Card } from '../components/ui';
import type { Navegar } from '../tipos';
import { ETIQUETA_ESTADO, formatoDia, formatoFecha, type ProgresoEstudianteGrupo } from '../tiposGrupos';

type Props = { navegar: Navegar; grupoId: string; estudianteId: string };

export default function ProgresoEstudianteView({ navegar, grupoId, estudianteId }: Props) {
  const [datos, setDatos] = useState<ProgresoEstudianteGrupo | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<ProgresoEstudianteGrupo>(`/grupos/${grupoId}/estudiantes/${estudianteId}/progreso`)
      .then(setDatos)
      .catch((err) => setError(err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.'));
  }, [grupoId, estudianteId]);

  const volver = () => navegar('progresoGrupo', { grupoId });

  if (error)
    return (
      <div className="vista">
        <Alert tipo="error">{error}</Alert>
        <div>
          <Button variante="secundario" onClick={volver}>
            Volver
          </Button>
        </div>
      </div>
    );
  if (!datos) return <p className="cargando">Cargando progreso...</p>;

  const estadisticas = [
    ['Nivel MCER', datos.nivelMCER ?? 'Sin prueba de nivel'],
    ['Nivel de jugador', datos.nivelJugador],
    ['Racha actual', `${datos.rachaActual} días`],
    ['Último día activo', formatoDia(datos.ultimoDiaActivo)],
    ['Capítulos aprobados', datos.capitulosCompletados],
  ];

  return (
    <div className="vista">
      <div className="vista-encabezado">
        <button type="button" className="btn-enlace" onClick={volver}>
          ← Volver al progreso del grupo
        </button>
        <h1>{datos.nombre}</h1>
      </div>

      <Card titulo="Resumen">
        <dl className="estadisticas">
          {estadisticas.map(([etiqueta, valor]) => (
            <div key={etiqueta} className="estadistica">
              <dt>{etiqueta}</dt>
              <dd>{valor}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card titulo="Avance en las asignaciones">
        {datos.asignaciones.length === 0 && <p className="texto-suave">El grupo todavía no tiene asignaciones.</p>}
        <div className="tabla-scroll">
          {datos.asignaciones.length > 0 && (
            <table className="tabla">
              <thead>
                <tr>
                  <th>Capítulo</th>
                  <th>Entrega</th>
                  <th>Estado</th>
                  <th>Puntaje</th>
                  <th>Estrellas</th>
                  <th>Completado</th>
                </tr>
              </thead>
              <tbody>
                {datos.asignaciones.map((a) => (
                  <tr key={a.asignacionId}>
                    <td>{a.titulo}</td>
                    <td>{formatoFecha(a.fechaLimite)}</td>
                    <td>
                      <span className={`etiqueta etiqueta-${a.estado}`}>{ETIQUETA_ESTADO[a.estado]}</span>
                    </td>
                    <td>{a.puntaje ?? '—'}</td>
                    <td>{a.estrellas ? '★'.repeat(a.estrellas) : '—'}</td>
                    <td>
                      {a.completadoEn ? (
                        <>
                          {formatoFecha(a.completadoEn)}{' '}
                          <span className={a.aTiempo ? 'texto-exito' : 'fecha-vencida'}>{a.aTiempo ? '(a tiempo)' : '(tarde)'}</span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}
