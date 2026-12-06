"use client";

import { CartaMesa } from "./publico/CartaMesa";
import { CargandoTienda, TiendaNoDisponible } from "./publico/comunes";
import { SitioTienda } from "./publico/SitioTienda";
import { useTiendaPublica } from "./publico/useTiendaPublica";
import type { VistaTienda } from "./rutas";

/**
 * Tienda pública. `/<enlace>/` es el sitio de la pastelería; `/<enlace>/carta/`
 * es la carta para pedir desde la mesa con el pase del QR.
 */
export function PaginaTienda({ slug, vista }: { slug: string; vista: VistaTienda }) {
  const { carta, noExiste, pase, setPase, refrescarPase } = useTiendaPublica(slug);

  if (noExiste) return <TiendaNoDisponible />;
  if (!carta) return <CargandoTienda />;
  if (vista === "carta")
    return <CartaMesa carta={carta} pase={pase} setPase={setPase} refrescarPase={refrescarPase} />;
  return <SitioTienda carta={carta} />;
}
