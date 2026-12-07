import { useState, type FormEvent } from 'react';
import type { ActividadJuego, EstadoEstudiante, Respuesta } from '../tiposJuego';
import { Button, Input, Select } from './ui';

export const XP_POR_NIVEL = 100; // igual que en el backend (gamificacion.ts)

type PropsActividad = {
  actividad: ActividadJuego;
  enviando: boolean;
  bloqueada: boolean; // ya se respondió y se está mostrando la corrección
  alResponder: (respuesta: Respuesta) => void;
};

// Elige el componente según el modo de la actividad
export function Actividad(props: PropsActividad) {
  const { actividad } = props;
  return (
    <div className="actividad">
      <p className="actividad-enunciado">{actividad.enunciado}</p>
      {actividad.audioUrl && <audio className="actividad-audio" controls src={actividad.audioUrl} />}
      {actividad.modo === 'opcion_unica' && <OpcionUnica {...props} />}
      {actividad.modo === 'texto_libre' && <TextoLibre {...props} />}
      {actividad.modo === 'ordenar' && <Ordenar {...props} />}
      {actividad.modo === 'emparejar' && <Emparejar {...props} />}
    </div>
  );
}

// Vocabulario, comprensión y escucha: elegir una opción
function OpcionUnica({ actividad, enviando, bloqueada, alResponder }: PropsActividad) {
  const [elegida, setElegida] = useState<string | null>(null);
  return (
    <>
      <div className="juego-opciones" role="radiogroup">
        {(actividad.opciones ?? []).map((o) => (
          <button
            key={o.clave}
            type="button"
            role="radio"
            aria-checked={elegida === o.clave}
            className={`juego-opcion ${elegida === o.clave ? 'juego-opcion-elegida' : ''}`}
            onClick={() => setElegida(o.clave)}
            disabled={bloqueada}
          >
            <span className="juego-opcion-clave">{o.clave.toUpperCase()}</span> {o.texto}
          </button>
        ))}
      </div>
      {!bloqueada && (
        <Button onClick={() => elegida && alResponder(elegida)} disabled={!elegida} cargando={enviando}>
          Comprobar
        </Button>
      )}
    </>
  );
}

// Escucha (escribir) y escritura corta: texto libre
function TextoLibre({ enviando, bloqueada, alResponder }: PropsActividad) {
  const [texto, setTexto] = useState('');
  function enviar(e: FormEvent) {
    e.preventDefault();
    if (texto.trim()) alResponder(texto.trim());
  }
  return (
    <form className="formulario" onSubmit={enviar}>
      <Input etiqueta="Tu respuesta" value={texto} onChange={(e) => setTexto(e.target.value)} disabled={bloqueada} maxLength={500} autoFocus />
      {!bloqueada && (
        <Button type="submit" disabled={!texto.trim()} cargando={enviando}>
          Comprobar
        </Button>
      )}
    </form>
  );
}

// Ordenar: se tocan las palabras en orden para armar la oración
function Ordenar({ actividad, enviando, bloqueada, alResponder }: PropsActividad) {
  const opciones = actividad.opciones ?? [];
  const [orden, setOrden] = useState<string[]>([]);
  const texto = (clave: string) => opciones.find((o) => o.clave === clave)?.texto ?? clave;

  return (
    <>
      <div className="ordenar-respuesta" aria-label="Tu oración">
        {orden.length === 0 && <span className="texto-suave">Toca las palabras en orden.</span>}
        {orden.map((clave) => (
          <button key={clave} type="button" className="ficha ficha-puesta" disabled={bloqueada} onClick={() => setOrden(orden.filter((c) => c !== clave))}>
            {texto(clave)}
          </button>
        ))}
      </div>
      <div className="ordenar-fichas">
        {opciones
          .filter((o) => !orden.includes(o.clave))
          .map((o) => (
            <button key={o.clave} type="button" className="ficha" disabled={bloqueada} onClick={() => setOrden([...orden, o.clave])}>
              {o.texto}
            </button>
          ))}
      </div>
      {!bloqueada && (
        <Button onClick={() => alResponder(orden)} disabled={orden.length !== opciones.length} cargando={enviando}>
          Comprobar
        </Button>
      )}
    </>
  );
}

// Emparejar: a cada palabra de la izquierda se le elige su pareja
function Emparejar({ actividad, enviando, bloqueada, alResponder }: PropsActividad) {
  const izquierda = (actividad.opciones ?? []).filter((o) => o.lado !== 'derecha');
  const derecha = (actividad.opciones ?? []).filter((o) => o.lado === 'derecha');
  const [pares, setPares] = useState<Record<string, string>>({});
  const completos = izquierda.every((o) => pares[o.clave]);

  return (
    <>
      <div className="emparejar">
        {izquierda.map((o) => (
          <Select
            key={o.clave}
            etiqueta={o.texto}
            value={pares[o.clave] ?? ''}
            disabled={bloqueada}
            onChange={(e) => setPares({ ...pares, [o.clave]: e.target.value })}
            opciones={[{ valor: '', texto: 'Elige...' }, ...derecha.map((d) => ({ valor: d.clave, texto: d.texto }))]}
          />
        ))}
      </div>
      {!bloqueada && (
        <Button onClick={() => alResponder(izquierda.map((o) => `${o.clave}-${pares[o.clave]}`))} disabled={!completos} cargando={enviando}>
          Comprobar
        </Button>
      )}
    </>
  );
}

// Respuesta correcta en texto, para mostrarla después de corregir
export function textoRespuesta(actividad: ActividadJuego, respuesta: Respuesta) {
  const textoDe = (clave: string) => actividad.opciones?.find((o) => o.clave === clave)?.texto ?? clave;
  if (!Array.isArray(respuesta)) return actividad.modo === 'opcion_unica' ? textoDe(respuesta) : respuesta;
  if (actividad.modo === 'ordenar') return respuesta.map(textoDe).join(' ');
  return respuesta.map((par) => par.replace('-', ' = ')).join(', ');
}

// Barra de XP del nivel actual, monedas y racha
export function BarraEstado({ estado }: { estado: EstadoEstudiante }) {
  const xpEnNivel = estado.xp % XP_POR_NIVEL;
  return (
    <div className="barra-estado" aria-label="Tu estado">
      <div className="barra-estado-nivel">
        <span>Nivel {estado.nivelJugador}</span>
        <div className="barra-xp" role="progressbar" aria-valuemin={0} aria-valuemax={XP_POR_NIVEL} aria-valuenow={xpEnNivel}>
          <div className="barra-xp-relleno" style={{ width: `${xpEnNivel}%` }} />
        </div>
        <span className="texto-suave">
          {xpEnNivel}/{XP_POR_NIVEL} XP
        </span>
      </div>
      <span className="juego-chip juego-chip-monedas" title="Monedas">
        🪙 {estado.monedas}
      </span>
      <span className="juego-chip juego-chip-racha" title="Racha de días">
        🔥 {estado.rachaActual} {estado.rachaActual === 1 ? 'día' : 'días'}
      </span>
    </div>
  );
}

// Estrellas de 1 a 3
export function Estrellas({ cantidad }: { cantidad: number | null }) {
  return (
    <span className="juego-estrellas" aria-label={`${cantidad ?? 0} de 3 estrellas`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= (cantidad ?? 0) ? 'juego-estrella-llena' : 'juego-estrella-vacia'}>
          ★
        </span>
      ))}
    </span>
  );
}