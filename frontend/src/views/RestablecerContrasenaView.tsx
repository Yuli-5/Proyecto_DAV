import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Input } from '../components/ui';

type Props = { token: string; alTerminar: () => void };

export default function RestablecerContrasenaView({ token, alTerminar }: Props) {
  const [contrasena, setContrasena] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [errorCampo, setErrorCampo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError('');
    setErrorCampo('');
    if (contrasena.length < 8) {
      setErrorCampo('Debe tener al menos 8 caracteres.');
      return;
    }
    if (contrasena !== confirmacion) {
      setErrorCampo('Las contraseñas no coinciden.');
      return;
    }

    setEnviando(true);
    try {
      await api('/auth/restablecer-contrasena', { method: 'POST', body: { token, nuevaContrasena: contrasena } });
      setListo(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="auth">
      <header className="inicio-barra">
        <span className="logo">LinguArena</span>
      </header>

      <main className="auth-caja">
        <form className="formulario" onSubmit={enviar} noValidate>
          <h1>Elige una contraseña nueva</h1>
          {listo ? (
            <>
              <Alert tipo="exito">Listo. Tu contraseña cambió y se cerraron tus otras sesiones.</Alert>
              <Button type="button" onClick={alTerminar}>
                Iniciar sesión
              </Button>
            </>
          ) : (
            <>
              {error && <Alert tipo="error">{error}</Alert>}
              <Input
                etiqueta="Contraseña nueva"
                type="password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres"
                required
              />
              <Input
                etiqueta="Repite la contraseña"
                type="password"
                value={confirmacion}
                onChange={(e) => setConfirmacion(e.target.value)}
                autoComplete="new-password"
                error={errorCampo}
                required
              />
              <Button type="submit" grande cargando={enviando}>
                Guardar contraseña
              </Button>
            </>
          )}
        </form>
      </main>
    </div>
  );
}