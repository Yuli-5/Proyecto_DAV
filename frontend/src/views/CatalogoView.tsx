import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Select } from '../components/ui';
import TarjetaStoryline from '../components/TarjetaStoryline';
import type { Navegar } from '../tipos';
import type { ListaStorylines } from '../tiposCatalogo';
import './catalogo.css';

type Props = { navegar: Navegar };

const LIMITE = 9;
const NIVELES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export default function CatalogoView({ navegar }: Props) {
  const [nivel, setNivel] = useState('');
  const [tema, setTema] = useState('');
  const [pagina, setPagina] = useState(1);
  const [lista, setLista] = useState<ListaStorylines | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [intento, setIntento] = useState(0); // sube al pulsar "Reintentar"
  // Los temas se van juntando de lo que llega, para que el filtro no pierda opciones al filtrar
  const [temas, setTemas] = useState<string[]>([]);

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError(null);

    const consulta = new URLSearchParams({ pagina: String(pagina), limite: String(LIMITE) });
    if (nivel) consulta.set('nivelMCER', nivel);
    if (tema) consulta.set('tema', tema);

    api<ListaStorylines>(`/storylines?${consulta}`)
      .then((r) => {
        if (!vigente) return;
        if (r.datos.length === 0 && pagina > 1 && r.paginacion.totalPaginas > 0) return setPagina(r.paginacion.totalPaginas);
        setLista(r);
        setTemas((previos) => [...new Set([...previos, ...r.datos.map((s) => s.tema)])].sort());
      })
      .catch((err) => vigente && setError(err instanceof ApiError ? err.mensajeCompleto() : 'No se pudo cargar el catálogo.'))
      .finally(() => vigente && setCargando(false));

    // Si cambian los filtros mientras carga, se ignora la respuesta anterior
    return () => {
      vigente = false;
    };
  }, [nivel, tema, pagina, intento]);

  const cambiarFiltro = (poner: (v: string) => void) => (valor: string) => {
    poner(valor);
    setPagina(1);
  };

  const hayFiltros = nivel !== '' || tema !== '';
  const limpiar = () => {
    setNivel('');
    setTema('');
    setPagina(1);
  };

  return (
    <div className="vista">
      <div className="vista-encabezado">
        <h1>Catálogo</h1>
        <p className="texto-suave">Elige una historia y practica inglés avanzando capítulo por capítulo.</p>
      </div>

      <div className="filtros">
        <Select
          etiqueta="Nivel"
          value={nivel}
          onChange={(e) => cambiarFiltro(setNivel)(e.target.value)}
          opciones={[{ valor: '', texto: 'Todos los niveles' }, ...NIVELES.map((n) => ({ valor: n, texto: n }))]}
        />
        <Select
          etiqueta="Tema"
          value={tema}
          onChange={(e) => cambiarFiltro(setTema)(e.target.value)}
          opciones={[{ valor: '', texto: 'Todos los temas' }, ...temas.map((t) => ({ valor: t, texto: t }))]}
        />
        {hayFiltros && (
          <Button variante="secundario" onClick={limpiar}>
            Quitar filtros
          </Button>
        )}
      </div>

      {error && (
        <div className="estado-error">
          <Alert tipo="error">{error}</Alert>
          <Button variante="secundario" onClick={() => setIntento(intento + 1)}>
            Reintentar
          </Button>
        </div>
      )}

      {cargando && !lista && <p className="cargando">Cargando historias...</p>}

      {lista && (
        <div aria-busy={cargando} style={{ opacity: cargando ? 0.6 : 1 }}>
          {lista.datos.length === 0 ? (
            <div className="vacio">
              {hayFiltros ? (
                <>
                  <h2>No hay historias con estos filtros</h2>
                  <p className="texto-suave">Prueba con otro nivel o tema.</p>
                  <Button variante="secundario" onClick={limpiar}>
                    Quitar filtros
                  </Button>
                </>
              ) : (
                <>
                  <h2>Todavía no hay historias publicadas</h2>
                  <p className="texto-suave">Vuelve más tarde: el administrador está preparando contenido nuevo.</p>
                </>
              )}
            </div>
          ) : (
            <div className="rejilla-storylines">
              {lista.datos.map((s) => (
                <TarjetaStoryline key={s.id} storyline={s} alAbrir={(storylineId) => navegar('storyline', { storylineId })} />
              ))}
            </div>
          )}
        </div>
      )}

      {lista && lista.paginacion.totalPaginas > 1 && (
        <nav className="paginacion" aria-label="Páginas del catálogo">
          <Button variante="secundario" disabled={pagina <= 1 || cargando} onClick={() => setPagina(pagina - 1)}>
            Anterior
          </Button>
          <span className="texto-suave">
            Página {lista.paginacion.pagina} de {lista.paginacion.totalPaginas}
          </span>
          <Button variante="secundario" disabled={pagina >= lista.paginacion.totalPaginas || cargando} onClick={() => setPagina(pagina + 1)}>
            Siguiente
          </Button>
        </nav>
      )}
    </div>
  );
}
