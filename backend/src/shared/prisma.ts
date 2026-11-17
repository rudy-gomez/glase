import { PrismaClient } from "@prisma/client";

/** Cliente único de Prisma para toda la API. */
export const prisma = new PrismaClient();
