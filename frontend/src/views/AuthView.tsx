// Iniciar sesión y registrarse (Integrante 1)
import { useState, type FormEvent } from 'react';
import { api, ApiError, guardarTokens } from '../api';
import { Alert, Button, Input, Select } from '../components/ui';
import type { AuthResponse, Perfil } from '../tipos';

type Modo = 'login' | 'registro';

type Props = {
  modoInicial: Modo;
  alVolver: () => void;
  alEntrar: (usuario: Perfil, esRegistro: boolean) => void;
  alOlvido: () => void;
};

const OPCIONES_ROL = [
  { valor: 'estudiante', texto: 'Estudiante: quiero aprender' },
  { valor: 'docente', texto: 'Docente: quiero crear grupos' },
];

export default function AuthView({ modoInicial, alVolver, alEntrar, alOlvido }: Props) {
  const [modo, setModo] = useState<Modo>(modoInicial);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [rol, setRol] = useState<'estudiante' | 'docente'>('estudiante');
  const [institucion, setInstitucion] = useState('');

  const [error, setError] = useState('');
  const [errorContrasena, setErrorContrasena] = useState('');
  const [enviando, setEnviando] = useState(false);

  function cambiarModo(nuevo: Modo) {
    setModo(nuevo);
    setError('');
    setErrorContrasena('');
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError('');
    setErrorContrasena('');

    if (modo === 'registro' && contrasena.length < 8) {
      setErrorContrasena('Debe tener al menos 8 caracteres.');
      return;
    }

    setEnviando(true);
    try {
      const respuesta =
        modo === 'login'
          ? await api<AuthResponse>('/auth/login', { method: 'POST', body: { correo, contrasena } })
          : await api<AuthResponse>('/auth/registro', {
              method: 'POST',
              body: {
                nombre,
                correo,
                contrasena,
                rol,
                ...(rol === 'docente' && institucion.trim() ? { institucion: institucion.trim() } : {}),
              },
            });
      guardarTokens(respuesta.tokens);
      alEntrar(respuesta.usuario, modo === 'registro');
    } catch (err) {
      setError(err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.');
      setEnviando(false);
    }
  }

  return (
    <div className="auth">
      <header className="inicio-barra">
        <span className="logo">LinguArena</span>
        <Button variante="secundario" onClick={alVolver}>
          ← Volver al inicio
        </Button>
      </header>

      <main className="auth-caja">
        <div className="pestanas" role="tablist">
          <button role="tab" aria-selected={modo === 'login'} className="pestana" onClick={() => cambiarModo('login')}>
            Iniciar sesión
          </button>
          <button role="tab" aria-selected={modo === 'registro'} className="pestana" onClick={() => cambiarModo('registro')}>
            Registrarse
          </button>
        </div>

        <form className="formulario" onSubmit={enviar} noValidate>
          <h1>{modo === 'login' ? 'Bienvenido de nuevo' : 'Crea tu cuenta'}</h1>

          {error && <Alert tipo="error">{error}</Alert>}

          {modo === 'registro' && (
            <Input etiqueta="Nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" required />
          )}
          <Input
            etiqueta="Correo"
            type="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            autoComplete="email"
            required
          />
          <Input
            etiqueta="Contraseña"
            type="password"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            autoComplete={modo === 'login' ? 'current-password' : 'new-password'}
            placeholder={modo === 'registro' ? 'Mínimo 8 caracteres' : undefined}
            error={errorContrasena}
            required/>
          
          {modo === 'login' && (
            <button type="button" className="btn-enlace" onClick={alOlvido}>
              ¿Olvidaste tu contraseña?
            </button>
          )}  

          {modo === 'registro' && (
            <>
              <Select
                etiqueta="Tipo de cuenta"
                opciones={OPCIONES_ROL}
                value={rol}
                onChange={(e) => setRol(e.target.value as 'estudiante' | 'docente')}
              />
              {rol === 'docente' && (
                <Input
                  etiqueta="Institución (opcional)"
                  value={institucion}
                  onChange={(e) => setInstitucion(e.target.value)}
                  autoComplete="organization"
                />
              )}
            </>
          )}

          <Button type="submit" grande cargando={enviando}>
            {modo === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}
          </Button>
        </form>
      </main>
    </div>
  );
}
