// Componentes básicos de la interfaz, para que todas las pantallas se vean igual
import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';

// ---------------------------------------------------------------------
// Button: <Button variante="secundario" cargando={guardando}>Guardar</Button>
// ---------------------------------------------------------------------
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: 'principal' | 'secundario' | 'peligro';
  cargando?: boolean;
  grande?: boolean;
};

export function Button({ variante = 'principal', cargando = false, grande = false, className = '', disabled, children, ...props }: ButtonProps) {
  return (
    <button
      className={`btn btn-${variante} ${grande ? 'btn-grande' : ''} ${className}`}
      disabled={disabled || cargando}
      aria-busy={cargando}
      {...props}
    >
      {cargando && <span className="spinner spinner-chico" aria-hidden="true" />}
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------
// Input: <Input etiqueta="Correo" type="email" value={...} onChange={...} error={errores.correo} />
// ---------------------------------------------------------------------
type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  etiqueta: string;
  error?: string;
};

export function Input({ etiqueta, error, id, className = '', ...props }: InputProps) {
  const idAuto = useId();
  const idCampo = id ?? idAuto;
  return (
    <div className={`campo ${className}`}>
      <label htmlFor={idCampo}>{etiqueta}</label>
      <input
        id={idCampo}
        className={error ? 'con-error' : ''}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${idCampo}-error` : undefined}
        {...props}
      />
      {error && (
        <span id={`${idCampo}-error`} className="campo-error">
          {error}
        </span>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Select: <Select etiqueta="Rol" opciones={[{ valor: 'a', texto: 'A' }]} value={...} onChange={...} />
// ---------------------------------------------------------------------
type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  etiqueta: string;
  opciones: { valor: string; texto: string }[];
  error?: string;
};

export function Select({ etiqueta, opciones, error, id, className = '', ...props }: SelectProps) {
  const idAuto = useId();
  const idCampo = id ?? idAuto;
  return (
    <div className={`campo ${className}`}>
      <label htmlFor={idCampo}>{etiqueta}</label>
      <select id={idCampo} className={error ? 'con-error' : ''} aria-invalid={Boolean(error)} {...props}>
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
      {error && <span className="campo-error">{error}</span>}
    </div>
  );
}

// ---------------------------------------------------------------------
// Card: <Card titulo="Mis datos">...</Card>
// ---------------------------------------------------------------------
export function Card({ titulo, children, className = '' }: { titulo?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`tarjeta ${className}`}>
      {titulo && <h2 className="tarjeta-titulo">{titulo}</h2>}
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------
// Alert: <Alert tipo="error">{mensaje}</Alert>
// ---------------------------------------------------------------------
export function Alert({ tipo = 'info', children }: { tipo?: 'error' | 'exito' | 'info'; children: ReactNode }) {
  return (
    <div className={`alerta alerta-${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}
