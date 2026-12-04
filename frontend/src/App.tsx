import { useCallback, useEffect, useState } from 'react';
import { api, EVENTO_SESION_EXPIRADA, limpiarTokens, obtenerAccessToken, obtenerRefreshToken } from './api';
import type { Perfil } from './tipos';
import InicioView from './views/InicioView';
import AuthView from './views/AuthView';
import PerfilView from './views/PerfilView';

type PantallaSinSesion = 'inicio' | 'login' | 'registro';

export default function App() {
  const [usuario, setUsuario] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(() => Boolean(obtenerAccessToken()));
  const [pantalla, setPantalla] = useState<PantallaSinSesion>('inicio');

  const terminarSesion = useCallback(() => {
    limpiarTokens();
    setUsuario(null);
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
    return <AuthView key={pantalla} modoInicial={pantalla} alVolver={() => setPantalla('inicio')} alEntrar={setUsuario} />;
  }

  // Con sesión: barra simple y el perfil
  return (
    <div className="app">
      <header className="app-barra">
        <span className="logo">LinguArena</span>
        <span className="app-usuario">{usuario.nombre}</span>
        <button className="btn btn-secundario" onClick={salir}>
          Salir
        </button>
      </header>

      <main className="app-contenido">
        <PerfilView usuario={usuario} alActualizar={setUsuario} />
      </main>
    </div>
  );
}
