/**
 * Datos de demostración para desarrollo. Borra todo y vuelve a crear:
 *
 *   Superadministrador    admin@glase.pe   Glase2026
 *   Administradora        maria@dulce.pe     Dulce2026     (Pastelería Dulce Ayacucho)
 *   Empleado / cajero     luis@dulce.pe      Cajero2026    (Sucursal Centro)
 *   Otro negocio          rosa@espiga.pe     Espiga2026    (para probar el aislamiento)
 *
 * El historial (ingresos y mermas de los últimos días, pagos de suscripción y negocios
 * adicionales del panel del superadministrador) es ficticio y solo sirve para la demostración.
 *
 * Son credenciales de prueba. En producción se reemplazan con variables de entorno
 * (SEED_SUPERADMIN_EMAIL, SEED_SUPERADMIN_NOMBRE, SEED_CLAVE_SUPERADMIN, SEED_CLAVE_ADMIN,
 * SEED_CLAVE_CAJERO y SEED_CLAVE_OTROS), porque este archivo es público en el repositorio.
 */
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { HasherArgon2 } from "../src/modules/acceso/infraestructura/hasher-argon2";
import { fechaEnLima, sumarDias } from "../src/shared/dominio/fechas";
import { periodoDelPago } from "../src/modules/plataforma/dominio/suscripcion";
import { normalizarBusqueda } from "../src/shared/dominio/texto";

const prisma = new PrismaClient();
const hasher = new HasherArgon2();

/** Contraseña desde el entorno si existe; si no, la de demostración. */
const clave = (variable: string, demostracion: string) => process.env[variable] || demostracion;

interface ProductoDemo {
  nombre: string;
  categoria: string;
  precio: number;
  unidad?: "UNIDAD" | "PORCION" | "KG";
  codigoBarras?: string;
  perecible?: boolean;
  stockMinimo: number;
  descripcion?: string;
  /** Lotes en la tienda Centro: [cantidad, días hasta el vencimiento]. */
  lotes: [number, number | null][];
}

const CATEGORIAS = ["Tortas", "Porciones", "Bocaditos", "Panes", "Bebidas", "Decoración"];

const PRODUCTOS: ProductoDemo[] = [
  {
    nombre: "Torta de chocolate",
    categoria: "Tortas",
    precio: 65,
    stockMinimo: 2,
    descripcion: "Bizcocho húmedo con fudge, 20 porciones.",
    lotes: [[3, 2]],
  },
  { nombre: "Torta tres leches", categoria: "Tortas", precio: 58, stockMinimo: 2, lotes: [[1, 1]] },
  { nombre: "Torta de lúcuma", categoria: "Tortas", precio: 70, stockMinimo: 1, lotes: [[2, 3]] },
  {
    nombre: "Cheesecake de fresa",
    categoria: "Tortas",
    precio: 75,
    stockMinimo: 1,
    lotes: [
      [1, -1],
      [1, 4],
    ],
  },
  {
    nombre: "Porción de chocolate",
    categoria: "Porciones",
    precio: 7.5,
    unidad: "PORCION",
    stockMinimo: 10,
    lotes: [
      [6, 0],
      [12, 2],
    ],
  },
  {
    nombre: "Porción tres leches",
    categoria: "Porciones",
    precio: 6.5,
    unidad: "PORCION",
    stockMinimo: 10,
    lotes: [[4, 1]],
  },
  {
    nombre: "Pie de limón",
    categoria: "Porciones",
    precio: 6,
    unidad: "PORCION",
    stockMinimo: 8,
    lotes: [[14, 3]],
  },
  { nombre: "Alfajor de maicena", categoria: "Bocaditos", precio: 2.5, stockMinimo: 20, lotes: [[45, 6]] },
  { nombre: "Pionono de manjar", categoria: "Bocaditos", precio: 4, stockMinimo: 10, lotes: [] },
  { nombre: "Empanada de pollo", categoria: "Bocaditos", precio: 5, stockMinimo: 12, lotes: [[18, 1]] },
  { nombre: "Pan chapla", categoria: "Panes", precio: 0.5, stockMinimo: 50, lotes: [[120, 1]] },
  { nombre: "Wawa de pan", categoria: "Panes", precio: 8, stockMinimo: 5, lotes: [[9, 4]] },
  {
    nombre: "Gaseosa 500 ml",
    categoria: "Bebidas",
    precio: 3.5,
    codigoBarras: "7750182000017",
    perecible: false,
    stockMinimo: 24,
    lotes: [[30, null]],
  },
  {
    nombre: "Agua sin gas 625 ml",
    categoria: "Bebidas",
    precio: 2,
    codigoBarras: "7751271000027",
    perecible: false,
    stockMinimo: 24,
    lotes: [[12, null]],
  },
  {
    nombre: "Velas de cumpleaños x12",
    categoria: "Decoración",
    precio: 4,
    codigoBarras: "7790040000039",
    perecible: false,
    stockMinimo: 10,
    lotes: [[25, null]],
  },
  {
    nombre: "Vela número dorada",
    categoria: "Decoración",
    precio: 3,
    codigoBarras: "7790040000046",
    perecible: false,
    stockMinimo: 10,
    lotes: [[4, null]],
  },
];

async function limpiar() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE "MovimientoCaja", "PagoVenta", "LineaVenta", "Venta", "ContadorVenta", "SesionCaja", "Caja",
             "Pago", "Plan", "Movimiento", "Lote", "Producto", "Categoria", "Turno", "Sesion",
             "IntentoAcceso", "UsuarioSucursal", "Usuario", "Ubicacion", "Sucursal", "Negocio" CASCADE
  `);
}

const ahora = new Date();
const hoy = fechaEnLima(ahora);
const fecha = (dias: number) => new Date(`${sumarDias(hoy, dias)}T00:00:00Z`);

/** Instante de un día pasado en hora de Lima, sin pasar de "ahora". */
function momento(diasAtras: number, hora: number, minuto = 0): Date {
  const valor = new Date(
    `${sumarDias(hoy, -diasAtras)}T${String(hora).padStart(2, "0")}:${String(minuto).padStart(2, "0")}:00-05:00`,
  );
  return valor > ahora ? new Date(ahora.getTime() - 60_000) : valor;
}

const MOTIVOS_MERMA = ["Caída o daño", "Mal estado", "Degustación", "Error de producción"];

async function main() {
  await limpiar();

  // ── Superadministrador ──
  const superadmin = await prisma.usuario.create({
    data: {
      nombre: process.env.SEED_SUPERADMIN_NOMBRE || "Equipo Glasé",
      email: process.env.SEED_SUPERADMIN_EMAIL || "admin@glase.pe",
      passwordHash: await hasher.hash(clave("SEED_CLAVE_SUPERADMIN", "Glase2026")),
      rol: "SUPERADMIN",
    },
  });

  // ── Planes del servicio ──
  const esencial = await prisma.plan.create({
    data: {
      nombre: "Esencial",
      descripcion: "Un local con su equipo.",
      precioMensual: 59,
      limiteSucursales: 1,
      limiteUsuarios: 6,
    },
  });
  const crece = await prisma.plan.create({
    data: {
      nombre: "Crece",
      descripcion: "Hasta tres locales y un taller.",
      precioMensual: 119,
      limiteSucursales: 3,
      limiteUsuarios: 20,
    },
  });
  const cadena = await prisma.plan.create({
    data: {
      nombre: "Cadena",
      descripcion: "Cadenas con varias sucursales.",
      precioMensual: 249,
      limiteSucursales: 10,
      limiteUsuarios: 80,
      incluyeTienda: true,
    },
  });

  // ── Negocio principal con dos sucursales y un taller ──
  const negocio = await prisma.negocio.create({
    data: {
      nombre: "Pastelería Dulce Ayacucho",
      planId: crece.id,
      limiteSucursales: crece.limiteSucursales,
      limiteUsuarios: crece.limiteUsuarios,
      // Módulo adicional activado por el superadministrador.
      tiendaHabilitada: true,
      suscripcionInicio: fecha(-150),
      suscripcionVence: fecha(-150),
    },
  });

  const centro = await prisma.sucursal.create({
    data: {
      negocioId: negocio.id,
      nombre: "Centro",
      direccion: "Jr. 28 de Julio 145, Huamanga",
      ubicacion: { create: { negocioId: negocio.id, nombre: "Tienda Centro", tipo: "TIENDA" } },
    },
    include: { ubicacion: true },
  });

  const sanJuan = await prisma.sucursal.create({
    data: {
      negocioId: negocio.id,
      nombre: "San Juan Bautista",
      direccion: "Av. Cusco 320, San Juan Bautista",
      ubicacion: { create: { negocioId: negocio.id, nombre: "Tienda San Juan Bautista", tipo: "TIENDA" } },
    },
  });

  await prisma.ubicacion.create({
    data: { negocioId: negocio.id, nombre: "Taller central", tipo: "ALMACEN" },
  });

  // ── Tienda virtual y mesas con QR ──
  await prisma.tienda.create({
    data: {
      negocioId: negocio.id,
      slug: "dulce-ayacucho",
      descripcion: "Tortas, postres y bocaditos hechos cada mañana en Huamanga. Pide desde tu mesa.",
      colorMarca: "#1b4636",
      direccion: "Jr. 28 de Julio 145, Huamanga",
      horario: "Lun a sáb · 8:00 a. m. – 9:00 p. m.",
      instagram: "dulceayacucho",
      publicada: true,
    },
  });
  const codigos = ["DULCE2M01", "DULCE2M02", "DULCE2M03", "DULCE2M04", "SJBTA2M01", "SJBTA2M02"];
  for (const [i, codigo] of codigos.entries()) {
    await prisma.mesa.create({
      data: {
        negocioId: negocio.id,
        sucursalId: i < 4 ? centro.id : sanJuan.id,
        nombre: `Mesa ${(i % 4) + 1}`,
        codigo,
      },
    });
  }

  const maria = await prisma.usuario.create({
    data: {
      negocioId: negocio.id,
      nombre: "María Quispe",
      email: "maria@dulce.pe",
      passwordHash: await hasher.hash(clave("SEED_CLAVE_ADMIN", "Dulce2026")),
      rol: "ADMIN",
    },
  });

  const luis = await prisma.usuario.create({
    data: {
      negocioId: negocio.id,
      nombre: "Luis Huamán",
      email: "luis@dulce.pe",
      passwordHash: await hasher.hash(clave("SEED_CLAVE_CAJERO", "Cajero2026")),
      rol: "EMPLEADO",
      permisos: [
        "inventario.consultar",
        "inventario.ingresar",
        "inventario.merma",
        "caja.operar",
        "ventas.registrar",
      ],
      sucursales: { create: [{ sucursalId: centro.id }] },
    },
  });

  // ── Cajas: dos en Centro y una en San Juan Bautista (spec 005) ──
  await prisma.caja.createMany({
    data: [
      { negocioId: negocio.id, sucursalId: centro.id, nombre: "Caja 1" },
      { negocioId: negocio.id, sucursalId: centro.id, nombre: "Caja 2" },
      { negocioId: negocio.id, sucursalId: sanJuan.id, nombre: "Caja 1" },
    ],
  });

  // ── Turnos de Luis: de hoy a 5 días, de 6:00 a 23:00 (hora de Lima, UTC-5), para poder demostrar a cualquier hora ──
  const hoy = fechaEnLima(new Date());
  for (let dia = 0; dia < 6; dia++) {
    const fecha = sumarDias(hoy, dia);
    await prisma.turno.create({
      data: {
        negocioId: negocio.id,
        usuarioId: luis.id,
        sucursalId: centro.id,
        inicio: new Date(`${fecha}T06:00:00-05:00`),
        fin: new Date(`${fecha}T23:00:00-05:00`),
      },
    });
  }

  // ── Catálogo ──
  const categorias = new Map<string, string>();
  for (const nombre of CATEGORIAS) {
    const categoria = await prisma.categoria.create({ data: { negocioId: negocio.id, nombre } });
    categorias.set(nombre, categoria.id);
  }

  // ── Productos con sus lotes en la tienda Centro ──
  const tiendaCentro = centro.ubicacion!.id;

  for (const [indice, demo] of PRODUCTOS.entries()) {
    const producto = await prisma.producto.create({
      data: {
        negocioId: negocio.id,
        categoriaId: categorias.get(demo.categoria)!,
        nombre: demo.nombre,
        nombreBusqueda: normalizarBusqueda(demo.nombre),
        descripcion: demo.descripcion,
        precio: demo.precio,
        unidad: demo.unidad ?? "UNIDAD",
        codigoBarras: demo.codigoBarras,
        perecible: demo.perecible ?? true,
        stockMinimo: demo.stockMinimo,
      },
    });

    for (const [j, [cantidad, dias]] of demo.lotes.entries()) {
      // Cada lote ingresó unos días atrás; los perecibles, pocos días antes de vencer.
      const semilla = indice * 7 + j * 3;
      const maximo = dias === null ? 12 : Math.max(0, Math.min(4, dias + 3));
      const diasAtras = semilla % (maximo + 1);
      const merma = semilla % 3 === 0 && diasAtras > 0 ? 1 + (semilla % 2) : 0;

      const lote = await prisma.lote.create({
        data: {
          negocioId: negocio.id,
          productoId: producto.id,
          ubicacionId: tiendaCentro,
          vencimiento: dias === null ? null : fecha(dias),
          cantidadInicial: cantidad + merma,
          cantidad,
          creadoEn: momento(diasAtras, 7, semilla % 50),
        },
      });

      await prisma.movimiento.create({
        data: {
          negocioId: negocio.id,
          operacionId: randomUUID(),
          tipo: "INGRESO",
          productoId: producto.id,
          ubicacionId: tiendaCentro,
          loteId: lote.id,
          cantidad: cantidad + merma,
          motivo: dias === null ? "Compra a proveedor" : "Producción del día",
          usuarioId: maria.id,
          creadoEn: momento(diasAtras, 7, semilla % 50),
        },
      });

      if (merma > 0) {
        await prisma.movimiento.create({
          data: {
            negocioId: negocio.id,
            operacionId: randomUUID(),
            tipo: "MERMA",
            productoId: producto.id,
            ubicacionId: tiendaCentro,
            loteId: lote.id,
            cantidad: -merma,
            motivo: MOTIVOS_MERMA[semilla % MOTIVOS_MERMA.length]!,
            usuarioId: luis.id,
            creadoEn: momento(Math.max(0, diasAtras - 1), 16, semilla % 50),
          },
        });
      }
    }
  }

  // ── Pagos mensuales de Dulce Ayacucho: cinco meses al día ──
  await registrarPagos(negocio.id, crece.id, 119, superadmin.id, [
    { diasAtras: 150, metodo: "TRANSFERENCIA" },
    { diasAtras: 121, metodo: "TRANSFERENCIA" },
    { diasAtras: 90, metodo: "YAPE" },
    { diasAtras: 61, metodo: "YAPE" },
    { diasAtras: 31, metodo: "TRANSFERENCIA" },
    { diasAtras: 2, metodo: "YAPE" },
  ]);

  // ── Segundo negocio, para demostrar el aislamiento ──
  const espiga = await crearNegocioDemo({
    nombre: "Panadería La Espiga",
    plan: esencial,
    admin: { nombre: "Rosa Mendoza", email: "rosa@espiga.pe", password: "Espiga2026" },
    inicio: -60,
  });
  await registrarPagos(espiga, esencial.id, 59, superadmin.id, [
    { diasAtras: 60, metodo: "EFECTIVO" },
    { diasAtras: 27, metodo: "EFECTIVO" },
  ]);

  // ── Otros clientes del servicio, para el panel del superadministrador ──
  const sanBlas = await crearNegocioDemo({
    nombre: "Dulcería San Blas",
    plan: esencial,
    admin: { nombre: "Jorge Palomino", email: "jorge@sanblas.pe", password: "SanBlas2026" },
    inicio: -66,
  });
  await registrarPagos(sanBlas, esencial.id, 59, superadmin.id, [
    { diasAtras: 66, metodo: "PLIN" },
    { diasAtras: 35, metodo: "PLIN" },
  ]);

  const wari = await crearNegocioDemo({
    nombre: "Pastelería Wari",
    plan: cadena,
    admin: { nombre: "Elena Cárdenas", email: "elena@wari.pe", password: "Wari2026" },
    inicio: -80,
    suspendido: true,
  });
  await registrarPagos(wari, cadena.id, 249, superadmin.id, [
    { diasAtras: 80, metodo: "TRANSFERENCIA", meses: 2 },
  ]);

  const barrio = await crearNegocioDemo({
    nombre: "Café Pastelería El Barrio",
    plan: crece,
    admin: { nombre: "Andrés Vega", email: "andres@elbarrio.pe", password: "Barrio2026" },
    inicio: -20,
  });
  await registrarPagos(barrio, crece.id, 119, superadmin.id, [
    { diasAtras: 20, metodo: "TARJETA", meses: 3 },
  ]);

  await crearNegocioDemo({
    nombre: "Tortas Mamá Rosa",
    plan: esencial,
    admin: { nombre: "Rosa Huamaní", email: "rosa@mamarosa.pe", password: "MamaRosa2026" },
    inicio: -5,
    diasPrueba: 14,
  });

  console.log("Datos de demostración listos.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

interface NegocioDemo {
  nombre: string;
  plan: { id: string; limiteSucursales: number; limiteUsuarios: number };
  admin: { nombre: string; email: string; password: string };
  /** Días atrás en que empezó la suscripción. */
  inicio: number;
  diasPrueba?: number;
  suspendido?: boolean;
}

/** Negocio con una sucursal y su administrador. La vigencia la fijan sus pagos. */
async function crearNegocioDemo(demo: NegocioDemo): Promise<string> {
  const negocio = await prisma.negocio.create({
    data: {
      nombre: demo.nombre,
      estado: demo.suspendido ? "SUSPENDIDO" : "ACTIVO",
      planId: demo.plan.id,
      limiteSucursales: demo.plan.limiteSucursales,
      limiteUsuarios: demo.plan.limiteUsuarios,
      suscripcionInicio: fecha(demo.inicio),
      suscripcionVence: fecha(demo.inicio + (demo.diasPrueba ?? 0)),
    },
  });

  await prisma.sucursal.create({
    data: {
      negocioId: negocio.id,
      nombre: "Principal",
      ubicacion: { create: { negocioId: negocio.id, nombre: "Tienda Principal", tipo: "TIENDA" } },
    },
  });

  await prisma.usuario.create({
    data: {
      negocioId: negocio.id,
      nombre: demo.admin.nombre,
      email: demo.admin.email,
      passwordHash: await hasher.hash(clave("SEED_CLAVE_OTROS", demo.admin.password)),
      rol: "ADMIN",
    },
  });

  return negocio.id;
}

type Metodo = "EFECTIVO" | "TRANSFERENCIA" | "YAPE" | "PLIN" | "TARJETA";

/** Registra pagos en orden y extiende la vigencia igual que el caso de uso RegistrarPago. */
async function registrarPagos(
  negocioId: string,
  planId: string,
  precio: number,
  registradoPorId: string,
  pagos: { diasAtras: number; metodo: Metodo; meses?: number }[],
) {
  let vence: string | null = sumarDias(hoy, -pagos[0]!.diasAtras - 1);

  for (const pago of pagos) {
    const fechaPago = sumarDias(hoy, -pago.diasAtras);
    const meses = pago.meses ?? 1;
    const periodo = periodoDelPago(vence, fechaPago, meses);

    await prisma.pago.create({
      data: {
        negocioId,
        planId,
        monto: precio * meses,
        meses,
        fechaPago: new Date(`${fechaPago}T00:00:00Z`),
        periodoDesde: new Date(`${periodo.desde}T00:00:00Z`),
        periodoHasta: new Date(`${periodo.hasta}T00:00:00Z`),
        metodo: pago.metodo,
        registradoPorId,
      },
    });

    vence = periodo.hasta;
  }

  await prisma.negocio.update({
    where: { id: negocioId },
    data: { suscripcionVence: new Date(`${vence}T00:00:00Z`) },
  });
}
