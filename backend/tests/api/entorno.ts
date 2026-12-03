/**
 * Entorno compartido de las pruebas de API: base limpia, dos negocios y
 * agentes HTTP que conservan la cookie de sesión.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { crearApp } from "../../src/app";
import { ImagenesLocal } from "../../src/modules/catalogo";
import { HasherArgon2 } from "../../src/modules/acceso/infraestructura/hasher-argon2";

export const prisma = new PrismaClient();

export const app = crearApp(prisma, {
  produccion: false,
  corsOrigins: ["http://localhost:3000"],
  almacenImagenes: new ImagenesLocal(mkdtempSync(join(tmpdir(), "glase-fotos-"))),
  // Las pruebas cambian datos directamente en la base: sin caché ven siempre lo último.
  cacheCatalogoMs: 0,
  // Google de prueba: acepta «token-de-google:<correo>» sin salir a internet.
  google: {
    clientId: "prueba.apps.googleusercontent.com",
    verificar: async (credencial) =>
      credencial.startsWith(TOKEN_GOOGLE) ? { email: credencial.slice(TOKEN_GOOGLE.length) } : null,
  },
});

export const PASSWORD = "Prueba2026";
export const TOKEN_GOOGLE = "token-de-google:";

export interface Escenario {
  negocioA: {
    id: string;
    sucursalId: string;
    tiendaId: string;
    otraSucursalId: string;
    otraTiendaId: string;
  };
  negocioB: { id: string; sucursalId: string; tiendaId: string };
  categoriaA: string;
  planId: string;
}

let hashPrueba: string | undefined;

/** Borra todo y crea: superadmin, negocio A (admin + empleado), negocio B (admin). */
export async function prepararEscenario(): Promise<Escenario> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE "MovimientoCaja", "PagoVenta", "LineaVenta", "Venta", "ContadorVenta", "SesionCaja", "Caja", "Pago", "Plan", "Movimiento", "Lote", "Producto", "Categoria", "Turno", "Sesion", "IntentoAcceso",
             "UsuarioSucursal", "Usuario", "Ubicacion", "Sucursal", "Negocio" CASCADE
  `);

  hashPrueba ??= await new HasherArgon2().hash(PASSWORD);
  const passwordHash = hashPrueba;

  await prisma.usuario.create({
    data: { nombre: "Super", email: "super@test.pe", passwordHash, rol: "SUPERADMIN" },
  });

  const crearNegocio = async (nombre: string) => {
    const negocio = await prisma.negocio.create({ data: { nombre, limiteSucursales: 3, limiteUsuarios: 5 } });
    const sucursal = await prisma.sucursal.create({
      data: {
        negocioId: negocio.id,
        nombre: "Centro",
        ubicacion: { create: { negocioId: negocio.id, nombre: "Tienda Centro", tipo: "TIENDA" } },
      },
      include: { ubicacion: true },
    });
    return { negocio, sucursal };
  };

  const a = await crearNegocio("Negocio A");
  const b = await crearNegocio("Negocio B");

  const otra = await prisma.sucursal.create({
    data: {
      negocioId: a.negocio.id,
      nombre: "Norte",
      ubicacion: { create: { negocioId: a.negocio.id, nombre: "Tienda Norte", tipo: "TIENDA" } },
    },
    include: { ubicacion: true },
  });

  await prisma.usuario.createMany({
    data: [
      { negocioId: a.negocio.id, nombre: "Admin A", email: "admin@a.pe", passwordHash, rol: "ADMIN" },
      { negocioId: b.negocio.id, nombre: "Admin B", email: "admin@b.pe", passwordHash, rol: "ADMIN" },
    ],
  });

  await prisma.usuario.create({
    data: {
      negocioId: a.negocio.id,
      nombre: "Empleado A",
      email: "empleado@a.pe",
      passwordHash,
      rol: "EMPLEADO",
      permisos: ["inventario.consultar", "inventario.ingresar", "inventario.merma"],
      sucursales: { create: [{ sucursalId: a.sucursal.id }] },
    },
  });

  // Cajero de Centro: vende y opera caja, pero no retira efectivo ni anula ventas.
  await prisma.usuario.create({
    data: {
      negocioId: a.negocio.id,
      nombre: "Cajero A",
      email: "cajero@a.pe",
      passwordHash,
      rol: "EMPLEADO",
      permisos: ["caja.operar", "ventas.registrar"],
      sucursales: { create: [{ sucursalId: a.sucursal.id }] },
    },
  });

  const categoria = await prisma.categoria.create({ data: { negocioId: a.negocio.id, nombre: "Tortas" } });
  const plan = await prisma.plan.create({
    data: { nombre: "Básico", precioMensual: 50, limiteSucursales: 3, limiteUsuarios: 5 },
  });

  return {
    negocioA: {
      id: a.negocio.id,
      sucursalId: a.sucursal.id,
      tiendaId: a.sucursal.ubicacion!.id,
      otraSucursalId: otra.id,
      otraTiendaId: otra.ubicacion!.id,
    },
    negocioB: { id: b.negocio.id, sucursalId: b.sucursal.id, tiendaId: b.sucursal.ubicacion!.id },
    categoriaA: categoria.id,
    planId: plan.id,
  };
}

/** Agente con sesión iniciada; conserva la cookie entre solicitudes. */
export async function ingresar(email: string, password = PASSWORD) {
  const agente = request.agent(app);
  const respuesta = await agente.post("/api/v1/auth/login").send({ email, password });

  if (respuesta.status !== 200) {
    throw new Error(`No se pudo ingresar como ${email}: ${JSON.stringify(respuesta.body)}`);
  }

  return agente;
}
