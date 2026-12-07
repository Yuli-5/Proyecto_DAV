import { useCallback, useEffect, useState } from 'react';
import { api, EVENTO_SESION_EXPIRADA, limpiarTokens, obtenerAccessToken, obtenerRefreshToken } from './api';
import type { Navegar, Params, Perfil, Rol, Vista } from './tipos';
import InicioView from './views/InicioView';
import AuthView from './views/AuthView';
import PerfilView from './views/PerfilView';
import CatalogoView from './views/CatalogoView';
import StorylineView from './views/StorylineView';
import PruebaNivelView from './views/PruebaNivelView';
import MisInsigniasView from './views/MisInsigniasView';
import UnirseGrupoView from './views/UnirseGrupoView';
import MisGruposView from './views/MisGruposView';
import CargaView from './views/CargaView';

type PantallaSinSesion = 'inicio' | 'login' | 'registro';
type Ubicacion = { vista: Vista; params: Params };

// Menú según el rol
const MENU: Record<Rol, { vista: Vista; texto: string }[]> = {
  estudiante: [
    { vista: 'catalogo', texto: 'Catálogo' },
    { vista: 'pruebaNivel', texto: 'Prueba de nivel' },
    { vista: 'insignias', texto: 'Mis insignias' },
    { vista: 'unirseGrupo', texto: 'Unirse a grupo' },
    { vista: 'perfil', texto: 'Perfil' },
  ],
  docente: [
    { vista: 'misGrupos', texto: 'Mis grupos' },
    { vista: 'perfil', texto: 'Perfil' },
  ],
  administrador: [
    { vista: 'carga', texto: 'Carga' },
    { vista: 'perfil', texto: 'Perfil' },
  ],
};

const VISTA_INICIAL: Record<Rol, Vista> = {
  estudiante: 'catalogo',
  docente: 'misGrupos',
  administrador: 'carga',
};

export default function App() {
  const [usuario, setUsuario] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(() => Boolean(obtenerAccessToken()));
  const [pantalla, setPantalla] = useState<PantallaSinSesion>('inicio');
  // null = todavía no se eligió: se usa la vista inicial del rol
  const [ubicacion, setUbicacion] = useState<Ubicacion | null>(null);

  const navegar: Navegar = useCallback((vista, params = {}) => {
    setUbicacion({ vista, params });
    window.scrollTo(0, 0);
  }, []);

  const terminarSesion = useCallback(() => {
    limpiarTokens();
    setUsuario(null);
    setUbicacion(null);
    setPantalla('inicio');
  }, []);

  // Al cargar: si hay token guardado, recupera la sesión
  useEffect(() => {
    if (!obtenerAccessToken()) return;
    api<Perfil>('/usuarios/me')
      .then(setUsuario)
      .catch(terminarSesion)
      .finally(() => setCargando(false));
  }, [terminarSesion]);

  // api.ts avisa cuando la sesión venció y no se pudo renovar
  useEffect(() => {
    window.addEventListener(EVENTO_SESION_EXPIRADA, terminarSesion);
    return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, terminarSesion);
  }, [terminarSesion]);

  // RN-06: un estudiante recién registrado va directo a la prueba de nivel
  function alEntrar(nuevo: Perfil, esRegistro: boolean) {
    setUsuario(nuevo);
    setUbicacion(esRegistro && nuevo.rol === 'estudiante' ? { vista: 'pruebaNivel', params: {} } : null);
  }

  async function salir() {
    try {
      await api('/auth/logout', { method: 'POST', body: { refreshToken: obtenerRefreshToken() } });
    } catch {
      // Aunque falle (sin conexión, token vencido), igual cerramos la sesión en este navegador
    }
    terminarSesion();
  }

  if (cargando) return <p className="cargando">Cargando tu sesión...</p>;

  // Sin sesión: página de inicio, y desde ahí iniciar sesión o registrarse
  if (!usuario) {
    if (pantalla === 'inicio') {
      return <InicioView alIniciarSesion={() => setPantalla('login')} alRegistrarse={() => setPantalla('registro')} />;
    }
    return <AuthView key={pantalla} modoInicial={pantalla} alVolver={() => setPantalla('inicio')} alEntrar={alEntrar} />;
  }

  // Con sesión
  const menu = MENU[usuario.rol];

  // Si la vista no pertenece al rol, se cae a la inicial del rol
  let vista: Vista = VISTA_INICIAL[usuario.rol];
  let params: Params = {};
  if (ubicacion && (ubicacion.vista === 'storyline' || menu.some((m) => m.vista === ubicacion.vista))) {
    vista = ubicacion.vista;
    params = ubicacion.params;
  }

  let contenido;
  switch (vista) {
    case 'catalogo':
      contenido = <CatalogoView navegar={navegar} />;
      break;
    case 'storyline': {
      const storylineId = params.storylineId;
      // Sin id no hay nada que mostrar: vuelve al catálogo
      contenido = storylineId ? (
        <StorylineView navegar={navegar} storylineId={storylineId} />
      ) : (
        <CatalogoView navegar={navegar} />
      );
      break;
    }
    case 'pruebaNivel':
      contenido = <PruebaNivelView navegar={navegar} />;
      break;
    case 'insignias':
      contenido = <MisInsigniasView navegar={navegar} />;
      break;
    case 'unirseGrupo':
      contenido = <UnirseGrupoView navegar={navegar} />;
      break;
    case 'misGrupos':
      contenido = <MisGruposView navegar={navegar} />;
      break;
    case 'carga':
      contenido = <CargaView navegar={navegar} />;
      break;
    case 'perfil':
      contenido = <PerfilView usuario={usuario} alActualizar={setUsuario} />;
      break;
  }

  return (
    <div className="app">
      <header className="app-barra">
        <span className="logo">LinguArena</span>
        <nav className="app-menu" aria-label="Menú principal">
          {menu.map((item) => (
            <button
              key={item.vista}
              className="app-menu-item"
              aria-current={vista === item.vista || (vista === 'storyline' && item.vista === 'catalogo') ? 'page' : undefined}
              onClick={() => navegar(item.vista)}
            >
              {item.texto}
            </button>
          ))}
        </nav>
        <span className="app-usuario">{usuario.nombre}</span>
        <button className="btn btn-secundario" onClick={salir}>
          Salir
        </button>
      </header>

      <main className="app-contenido">{contenido}</main>
    </div>
  );
}