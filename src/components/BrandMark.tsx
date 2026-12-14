import Link from 'next/link';

/**
 * Sello de la marca: la flor de Amancay sobre un círculo crema.
 * Dibujada como vector (no imagen) para que se vea nítida en cualquier tamaño. Los mismos
 * dibujos están en public/brand/ (amancay-sello.svg y amancay-flor.svg) para redes o impresión,
 * y el favicon / íconos de la app salen de ahí (src/app/favicon.ico, icon.png, apple-icon.png).
 * El trazo es un poco más grueso que en el original para que no se pierda en tamaños chicos.
 */
export function BrandSeal({ className = 'h-11 w-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 2000 2000" className={className} aria-hidden="true">
      <circle cx="1000" cy="1000" r="1000" fill="#F3EDE2"/>
      <g transform="translate(1000 1000) scale(1.62) translate(-959.5 -1015)">
      <g stroke="#5C2E24" strokeWidth="16" strokeLinejoin="round">
      <path d="M0 0 C 101.6 -169.5 462.0 -161.1 462.0 0 C 462.0 161.1 101.6 169.5 0 0Z" transform="translate(959.5 1034) rotate(-90.00)" fill="#C4A057"/>
      <path d="M0 0 C 104.3 -169.5 474.1 -161.1 474.1 0 C 474.1 161.1 104.3 169.5 0 0Z" transform="translate(959.5 1034) rotate(149.03)" fill="#C4A057"/>
      <path d="M0 0 C 104.3 -169.5 474.1 -161.1 474.1 0 C 474.1 161.1 104.3 169.5 0 0Z" transform="translate(959.5 1034) rotate(30.97)" fill="#C4A057"/>
      <path d="M0 0 C 90.5 -132.6 411.4 -126.0 411.4 0 C 411.4 126.0 90.5 132.6 0 0Z" transform="translate(959.5 1034) rotate(-150.91)" fill="#F3E1C3"/>
      <path d="M0 0 C 90.5 -132.6 411.4 -126.0 411.4 0 C 411.4 126.0 90.5 132.6 0 0Z" transform="translate(959.5 1034) rotate(-29.09)" fill="#F3E1C3"/>
      <path d="M0 0 C 93.3 -123.1 424.0 -116.9 424.0 0 C 424.0 116.9 93.3 123.1 0 0Z" transform="translate(959.5 1034) rotate(90.00)" fill="#F3E1C3"/>
      </g>
      <g stroke="#5C2E24" strokeWidth="14" strokeLinecap="round" fill="none">
      <g transform="translate(767 931) rotate(30) scale(1 1)">
      <line x1="-115" y1="-34" x2="70" y2="-20.4"/>
      <line x1="-150" y1="-4" x2="90" y2="-2.4"/>
      <line x1="-120" y1="30" x2="70" y2="18.0"/>
      </g>
      <g transform="translate(1152.0 931) rotate(-30) scale(-1 1)">
      <line x1="-115" y1="-34" x2="70" y2="-20.4"/>
      <line x1="-150" y1="-4" x2="90" y2="-2.4"/>
      <line x1="-120" y1="30" x2="70" y2="18.0"/>
      </g>
      <line x1="939.5" y1="1170" x2="925.5" y2="1330"/>
      <line x1="959.5" y1="1155" x2="959.5" y2="1360"/>
      <line x1="979.5" y1="1170" x2="993.5" y2="1330"/>
      </g>
      <g stroke="#6E2A33" strokeWidth="15" strokeLinecap="round" fill="none">
      <path d="M959.5 1034 L 872 867"/>
      <path d="M959.5 1034 L 959.5 838"/>
      <path d="M959.5 1034 L 1047.0 867"/>
      </g>
      <circle cx="872" cy="867" r="19" fill="#6E2A33"/>
      <circle cx="959.5" cy="838" r="19" fill="#6E2A33"/>
      <circle cx="1047.0" cy="867" r="19" fill="#6E2A33"/>
      <circle cx="959.5" cy="1034" r="31" fill="#6E2A33"/>
      </g>
    </svg>
  );
}

export function BrandMark({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const name = tone === 'dark' ? 'text-[var(--ink-primary)]' : 'text-white';
  const sub = tone === 'dark' ? 'text-[var(--ink-gold)]' : 'text-[var(--ink-gold-on-dark)]';
  return (
    <Link href="/" className="group flex shrink-0 items-center gap-2.5 py-1 sm:gap-3">
      <BrandSeal className="h-10 w-10 shrink-0 sm:h-11 sm:w-11" />
      <span className="flex flex-col">
        <span translate="no" className={`font-display text-2xl leading-none sm:text-[26px] ${name}`}>
          Amancay
        </span>
        <span className={`mt-1 hidden text-[12px] font-bold uppercase leading-none tracking-[0.06em] sm:block ${sub}`}>
          Perfumería · Bazar · Mates
        </span>
      </span>
    </Link>
  );
}
