// Unirse a un grupo (Integrante 4, estudiante): escribe el código de invitación y ve sus grupos
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Card, Input } from '../components/ui';
import type { Navegar } from '../tipos';
import type { Grupo, ListaGrupos } from '../tiposGrupos';

type Props = { navegar: Navegar };

const mensajeDe = (err: unknown) => (err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.');

export default function UnirseGrupoView({ navegar }: Props) {
  const [codigo, setCodigo] = useState('');
  const [uniendo, setUniendo] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    try {
      setGrupos((await api<ListaGrupos>('/grupos?limite=100')).datos);
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDe(err) });
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function unirse(e: FormEvent) {
    e.preventDefault();
    setMensaje(null);
    setUniendo(true);
    try {
      const grupo = await api<Grupo>('/grupos/unirse', { method: 'POST', body: { codigoInvitacion: codigo.trim() } });
      setMensaje({ tipo: 'exito', texto: `Te uniste al grupo "${grupo.nombre}".` });
      setCodigo('');
      cargar();
    } catch (err) {
      // 404: el código no existe · 409: ya eras miembro
      setMensaje({ tipo: 'error', texto: mensajeDe(err) });
    } finally {
      setUniendo(false);
    }
  }

  return (
    <div className="vista">
      <div className="vista-encabezado">
        <h1>Unirse a un grupo</h1>
        <p className="texto-suave">Pídele a tu docente el código de 6 caracteres de su grupo.</p>
      </div>

      <div className="rejilla-2">
        <Card titulo="Tengo un código">
          <form className="formulario" onSubmit={unirse}>
            <Input
              etiqueta="Código de invitación"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              maxLength={6}
              placeholder="ABC234"
              autoComplete="off"
              required
            />
            {mensaje && <Alert tipo={mensaje.tipo}>{mensaje.texto}</Alert>}
            <Button type="submit" cargando={uniendo} disabled={codigo.trim().length < 6}>
              Unirme
            </Button>
          </form>
        </Card>

        <Card titulo="Mis grupos">
          {cargando && <p className="texto-suave">Cargando grupos...</p>}
          {!cargando && grupos.length === 0 && <p className="texto-suave">Aún no perteneces a ningún grupo.</p>}
          <ul className="lista-grupos">
            {grupos.map((g) => (
              <li key={g.id} className="grupo-item">
                <div className="grupo-info">
                  <strong>{g.nombre}</strong>
                  <span className="texto-suave">
                    {g.seccion ? `Sección ${g.seccion} · ` : ''}
                    {g.totalEstudiantes} {g.totalEstudiantes === 1 ? 'estudiante' : 'estudiantes'}
                  </span>
                </div>
                <Button variante="secundario" onClick={() => navegar('detalleGrupo', { grupoId: g.id })}>
                  Ver tareas
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
