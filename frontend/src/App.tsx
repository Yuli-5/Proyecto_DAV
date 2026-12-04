import { useState } from 'react';
import InicioView from './views/InicioView';

export default function App() {
  const [pantalla, setPantalla] = useState<'inicio' | 'login' | 'registro'>('inicio');

  if (pantalla === 'inicio') {
    return <InicioView alIniciarSesion={() => setPantalla('login')} alRegistrarse={() => setPantalla('registro')} />;
  }

  // Iniciar sesión y registro los hacemos después (AuthView)
  return (
    <div className="inicio-temporal">
      <p>Aquí va {pantalla === 'login' ? 'iniciar sesión' : 'el registro'}.</p>
      <button className="btn btn-secundario" onClick={() => setPantalla('inicio')}>
        Volver
      </button>
    </div>
  );
}