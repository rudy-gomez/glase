import { z } from "zod";

export const esquemaPaginacion = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export type Paginacion = z.infer<typeof esquemaPaginacion>;

export interface Pagina<T> {
  datos: T[];
  pagina: number;
  porPagina: number;
  total: number;
  totalPaginas: number;
}

export function paginar<T>(datos: T[], total: number, { pagina, porPagina }: Paginacion): Pagina<T> {
  return {
    datos,
    pagina,
    porPagina,
    total,
    totalPaginas: Math.max(1, Math.ceil(total / porPagina)),
  };
}

/** Valores para skip/take de Prisma. */
export function rango({ pagina, porPagina }: Paginacion) {
  return { skip: (pagina - 1) * porPagina, take: porPagina };
}
