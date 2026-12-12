// Recuperar contraseña: pide el correo y manda el enlace (Integrante 1)
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Input } from '../components/ui';

type Props = { alVolver: () => void };

export default function RecuperarContrasenaView({ alVolver }: Props) {
  const [correo, setCorreo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState('');

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await api('/auth/recuperar-contrasena', { method: 'POST', body: { correo } });
      setEnviado(true);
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
        <Button variante="secundario" onClick={alVolver}>
          ← Volver a iniciar sesión
        </Button>
      </header>

      <main className="auth-caja">
        <form className="formulario" onSubmit={enviar} noValidate>
          <h1>Recupera tu contraseña</h1>
          {enviado ? (
            <Alert tipo="exito">
              Si el correo está registrado, se generó un enlace para elegir una contraseña nueva. Vence en 30 minutos.
            </Alert>
          ) : (
            <>
              <p className="texto-suave">Escribe el correo de tu cuenta para generar un enlace.</p>
              {error && <Alert tipo="error">{error}</Alert>}
              <Input
                etiqueta="Correo"
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                autoComplete="email"
                required
              />
              <Button type="submit" grande cargando={enviando}>
                Enviar enlace
              </Button>
            </>
          )}
        </form>
      </main>
    </div>
  );
}