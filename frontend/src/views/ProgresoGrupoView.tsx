// Progreso grupal (Integrante 4, docente): resumen por asignación y lista de estudiantes
import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Card } from '../components/ui';
import type { Navegar } from '../tipos';
import { formatoFecha, type ProgresoGrupo } from '../tiposGrupos';

type Props = { navegar: Navegar; grupoId: string };

const LIMITE = 10;

export default function ProgresoGrupoView({ navegar, grupoId }: Props) {
  const [datos, setDatos] = useState<ProgresoGrupo | null>(null);
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<ProgresoGrupo>(`/grupos/${grupoId}/progreso?pagina=${pagina}&limite=${LIMITE}`)
      .then((r) => {
        setDatos(r);
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.'));
  }, [grupoId, pagina]);

  const volver = () => navegar('detalleGrupo', { grupoId });

  if (error)
    return (
      <div className="vista">
        <Alert tipo="error">{error}</Alert>
        <div>
          <Button variante="secundario" onClick={volver}>
            Volver al grupo
          </Button>
        </div>
      </div>
    );
  if (!datos) return <p className="cargando">Cargando progreso...</p>;

  return (
    <div className="vista">
      <div className="vista-encabezado">
        <button type="button" className="btn-enlace" onClick={volver}>
          ← Volver al grupo
        </button>
        <h1>Progreso del grupo</h1>
        <p className="texto-suave">{datos.totalEstudiantes} estudiantes · {datos.asignaciones.length} asignaciones</p>
      </div>

      <Card titulo="Resumen por asignación">
        {datos.asignaciones.length === 0 && <p className="texto-suave">Aún no hay capítulos asignados.</p>}
        <div className="tabla-scroll">
          {datos.asignaciones.length > 0 && (
            <table className="tabla">
              <thead>
                <tr>
                  <th>Capítulo</th>
                  <th>Entrega</th>
                  <th>Completaron</th>
                  <th>En curso</th>
                  <th>Sin iniciar</th>
                  <th>Avance</th>
                  <th>Puntaje prom.</th>
                </tr>
              </thead>
              <tbody>
                {datos.asignaciones.map((a) => (
                  <tr key={a.asignacionId}>
                    <td>{a.titulo}</td>
                    <td>{formatoFecha(a.fechaLimite)}</td>
                    <td>{a.completaron}</td>
                    <td>{a.enCurso}</td>
                    <td>{a.sinIniciar}</td>
                    <td>
                      <div className="barra" role="progressbar" aria-valuenow={a.porcentajeCompletado} aria-valuemin={0} aria-valuemax={100}>
                        <div className="barra-relleno" style={{ width: `${a.porcentajeCompletado}%` }} />
                      </div>
                      <span className="texto-suave">{a.porcentajeCompletado}%</span>
                    </td>
                    <td>{a.puntajePromedio ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <Card titulo="Estudiantes">
        {datos.estudiantes.length === 0 && <p className="texto-suave">Nadie se ha unido al grupo todavía.</p>}
        <div className="tabla-scroll">
          {datos.estudiantes.length > 0 && (
            <table className="tabla">
              <thead>
                <tr>
                  <th>Nombre</th>
                  <th>Nivel MCER</th>
                  <th>Racha</th>
                  <th>Capítulos aprobados</th>
                  <th>Asignaciones completadas</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {datos.estudiantes.map((e) => (
                  <tr key={e.estudianteId}>
                    <td>{e.nombre}</td>
                    <td>{e.nivelMCER ?? '—'}</td>
                    <td>{e.rachaActual} días</td>
                    <td>{e.capitulosCompletados}</td>
                    <td>
                      {e.asignaciones.filter((a) => a.estado === 'completado').length} / {e.asignaciones.length}
                    </td>
                    <td>
                      <Button variante="secundario" onClick={() => navegar('progresoEstudiante', { grupoId, estudianteId: e.estudianteId })}>
                        Ver detalle
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {datos.paginacion.totalPaginas > 1 && (
          <div className="paginacion-tabla">
            <Button variante="secundario" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
              Anterior
            </Button>
            <span className="texto-suave">
              Página {datos.paginacion.pagina} de {datos.paginacion.totalPaginas}
            </span>
            <Button variante="secundario" disabled={pagina >= datos.paginacion.totalPaginas} onClick={() => setPagina(pagina + 1)}>
              Siguiente
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
