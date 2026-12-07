import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { IconoInsignia } from '../components/insignias';
import { Alert, Button, Card } from '../components/ui';
import type { Navegar } from '../tipos';
import type { Insignia, ListaLogros, LogroObtenido } from '../tiposJuego';
import '../components/juego.css';


type Props = { navegar: Navegar };

export default function MisInsigniasView({ navegar }: Props) {
  const [logros, setLogros] = useState<LogroObtenido[] | null>(null);
  const [todas, setTodas] = useState<Insignia[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api<ListaLogros>('/usuarios/me/insignias?limite=100'), api<Insignia[]>('/insignias')])
      .then(([lista, catalogo]) => {
        setLogros(lista.datos);
        setTodas(catalogo);
      })
      .catch((err) => setError(err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.'));
  }, []);

  if (error) return <Alert tipo="error">{error}</Alert>;
  if (!logros) return <p className="cargando">Cargando insignias...</p>;

  const obtenidas = new Set(logros.map((l) => l.insignia.id));
  const faltan = todas.filter((i) => !obtenidas.has(i.id));

  return (
    <div className="vista">
      <div className="vista-encabezado">
        <h1>Mis insignias</h1>
        <p className="texto-suave">
          Tienes {logros.length} de {todas.length || logros.length}.
        </p>
      </div>

      <Card titulo="Obtenidas">
        {logros.length === 0 ? (
          <div className="formulario">
            <p className="texto-suave">Todavía no tienes insignias. Aprueba tu primer capítulo para ganar una.</p>
            <div>
              <Button onClick={() => navegar('catalogo')}>Ir al catálogo</Button>
            </div>
          </div>
        ) : (
          <ul className="lista-insignias">
            {logros.map((l) => (
              <li key={l.insignia.id} className="insignia">
                <IconoInsignia insignia={l.insignia} />
                <div>
                  <strong>{l.insignia.nombre}</strong>
                  <p className="texto-suave">{l.insignia.descripcion}</p>
                  <small className="texto-suave">Obtenida el {new Date(l.fechaObtencion).toLocaleDateString('es')}</small>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {faltan.length > 0 && (
        <Card titulo="Por conseguir">
          <ul className="lista-insignias">
            {faltan.map((i) => (
              <li key={i.id} className="insignia">
                <IconoInsignia insignia={i} apagada />
                <div>
                  <strong>{i.nombre}</strong>
                  <p className="texto-suave">{i.descripcion}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}