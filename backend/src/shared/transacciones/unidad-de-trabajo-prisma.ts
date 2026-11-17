import type { Prisma, PrismaClient } from "@prisma/client";
import type { UnidadDeTrabajo } from "./unidad-de-trabajo";

export type TransaccionPrisma = Prisma.TransactionClient;

/**
 * Adaptador de la Unidad de Trabajo con Prisma.
 * Recibe una fábrica que arma el contexto con los adaptadores conectados a `tx`.
 */
export class UnidadDeTrabajoPrisma<C> implements UnidadDeTrabajo<C> {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly crearContexto: (tx: TransaccionPrisma) => C,
  ) {}

  ejecutar<T>(trabajo: (contexto: C) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => trabajo(this.crearContexto(tx)), {
      // Lectura confirmada + FOR UPDATE en los lotes es suficiente para el stock.
      isolationLevel: "ReadCommitted",
      timeout: 10_000,
    });
  }
}
