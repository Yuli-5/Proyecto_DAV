import type { Navegar } from '../tipos';

type Props = { navegar: Navegar };

export default function CatalogoView({ navegar }: Props) {
  return (
    <div className="vista">
      <div className="vista-encabezado">
        <h1>Catálogo</h1>
        <p className="texto-suave">EJEMPLO SOLO CAMBIEN TODO ESTO.</p>
      </div>
    </div>
  );
}