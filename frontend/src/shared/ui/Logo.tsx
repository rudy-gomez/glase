/**
 * Isotipo de Sweetly: la "S" de merengue sobre chocolate, con su cereza.
 * Toma los colores del logo de la marca.
 */
export function Isotipo({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <rect width="48" height="48" rx="14" fill="#3b1d13" />
      <path
        d="M31.5 15.5c-2-2.6-5.2-3.6-8.6-3-3.6.7-5.9 3.3-5.5 6.3.5 3.3 4 4.4 7.1 5.3 3.4 1 6.6 2.2 6.9 5.6.3 3.6-2.9 6.5-7.2 6.6-3.4.1-6.2-1.3-7.9-3.8"
        fill="none"
        stroke="#f7e6cf"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="35.5" cy="11" r="4" fill="#cf2148" />
      <path
        d="M35.5 7.2c.4-2 1.8-3.3 3.6-3.6"
        stroke="#a8918a"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function Logo({ claro = false, className = "" }: { claro?: boolean; className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <Isotipo />
      <span
        className={`font-sans text-[22px] font-bold tracking-[-0.04em] ${claro ? "text-crema" : "text-chocolate-900"}`}
      >
        Sweetly
      </span>
    </span>
  );
}

/**
 * Borde de chocolate derretido. Cierra las bandas oscuras y las une con la
 * superficie clara de abajo: el recurso gráfico propio de la marca.
 */
export function Goteo({
  className = "",
  color = "var(--color-chocolate-900)",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg viewBox="0 0 1200 48" preserveAspectRatio="none" className={`block w-full ${className}`} aria-hidden>
      <path
        fill={color}
        d="M0 0h1200v14c-22 0-30 6-34 14-4 9-11 15-18 15s-12-6-13-14c-2-9-8-15-24-15h-96c-14 0-19 4-21 11-2 9-8 20-17 20s-14-9-15-17c-1-8-6-14-20-14H818c-15 0-20 5-22 13-3 12-9 17-16 17s-12-5-14-15c-2-9-8-15-22-15H572c-13 0-19 4-20 11-2 12-9 22-18 22-8 0-14-8-15-19-1-8-7-14-20-14H332c-14 0-19 5-21 13-2 9-8 14-15 14s-12-5-14-14c-2-8-7-13-21-13H118c-15 0-21 6-23 15-2 8-7 13-13 13-7 0-12-6-14-15-2-8-8-13-24-13H0Z"
      />
    </svg>
  );
}
