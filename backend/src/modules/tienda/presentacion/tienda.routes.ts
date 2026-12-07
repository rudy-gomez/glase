import { Router, type Response } from "express";
import multer from "multer";
import { manejar } from "../../../shared/http/async";
import { esquemaId, validar } from "../../../shared/http/validar";
import { type Seguridad, actorDeNegocio } from "../../acceso";
import type { CartaPublica } from "../aplicacion/carta-publica";
import type { ConfigurarTienda } from "../aplicacion/configurar-tienda";
import type { GestionarMesas } from "../aplicacion/gestionar-mesas";
import type { PedidosMesa } from "../aplicacion/pedidos-mesa";
import { MINUTOS_PASE } from "../dominio/pedido";
import {
  esquemaArchivoProducto,
  esquemaCambiosMesa,
  esquemaClaveCobro,
  esquemaCobroMesa,
  esquemaCodigoMesa,
  esquemaFiltroMesas,
  esquemaFotoGaleria,
  esquemaImagen,
  esquemaNuevaMesa,
  esquemaPedido,
  esquemaSlug,
  esquemaTienda,
} from "./tienda.schemas";

export interface DependenciasTienda {
  configurar: ConfigurarTienda;
  mesas: GestionarMesas;
  pedidos: PedidosMesa;
  carta: CartaPublica;
}

export interface OpcionesRutasTienda {
  produccion: boolean;
  /** Dirección de la interfaz; vacía cuando la API y la interfaz comparten sitio. */
  urlWeb: string;
}

export const COOKIE_PASE = "glase_mesa";

const recibirImagen = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

function enviarArchivo(res: Response, archivo: { contenido: Buffer; tipo: string }, cache: string) {
  res.setHeader("Cache-Control", cache);
  res.type(archivo.tipo).send(archivo.contenido);
}

export function crearRutasTienda(
  deps: DependenciasTienda,
  seguridad: Seguridad,
  opciones: OpcionesRutasTienda,
) {
  const router = Router();
  const { requiereSesion, requiereNegocio, requiereRol, requierePermiso } = seguridad;
  const delNegocio = [requiereSesion, requiereNegocio];
  const soloAdmin = [requiereSesion, requiereRol("ADMIN")];
  const cobra = [...delNegocio, requierePermiso("ventas.registrar")];

  // ─────────────────────── Mi tienda (administrador) ───────────────────────

  router.get(
    "/tienda/estado",
    ...delNegocio,
    manejar(async (req, res) => {
      const negocioId = actorDeNegocio(req).negocioId;
      res.json({
        habilitada: await deps.configurar.exigirHabilitada(negocioId).then(
          () => true,
          () => false,
        ),
      });
    }),
  );

  router.get(
    "/tienda",
    ...soloAdmin,
    manejar(async (req, res) => {
      res.json(await deps.configurar.obtener(actorDeNegocio(req).negocioId));
    }),
  );

  router.put(
    "/tienda",
    ...soloAdmin,
    manejar(async (req, res) => {
      const datos = validar(esquemaTienda, req.body);
      res.json(await deps.configurar.guardar(actorDeNegocio(req).negocioId, datos));
    }),
  );

  router.put(
    "/tienda/:imagen",
    ...soloAdmin,
    recibirImagen.single("imagen"),
    manejar(async (req, res) => {
      const { imagen } = validar(esquemaImagen, req.params);
      const contenido = req.file?.buffer ?? Buffer.alloc(0);
      res.json(await deps.configurar.subirImagen(actorDeNegocio(req).negocioId, imagen, contenido));
    }),
  );

  router.get(
    "/tienda/:imagen",
    ...soloAdmin,
    manejar(async (req, res) => {
      const { imagen } = validar(esquemaImagen, req.params);
      const archivo = await deps.configurar.obtenerImagen(actorDeNegocio(req).negocioId, imagen);
      enviarArchivo(res, archivo, "private, max-age=60");
    }),
  );

  // ──────────────────────────── Mesas ────────────────────────────

  router.get(
    "/mesas",
    ...soloAdmin,
    manejar(async (req, res) => {
      const { sucursalId } = validar(esquemaFiltroMesas, req.query);
      res.json({ datos: await deps.mesas.listar(actorDeNegocio(req).negocioId, sucursalId) });
    }),
  );

  router.post(
    "/mesas",
    ...soloAdmin,
    manejar(async (req, res) => {
      const datos = validar(esquemaNuevaMesa, req.body);
      res.status(201).json(await deps.mesas.crear(actorDeNegocio(req).negocioId, datos));
    }),
  );

  router.patch(
    "/mesas/:id",
    ...soloAdmin,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const cambios = validar(esquemaCambiosMesa, req.body);
      res.json(await deps.mesas.editar(actorDeNegocio(req).negocioId, id, cambios));
    }),
  );

  router.post(
    "/mesas/:id/codigo",
    ...soloAdmin,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      res.json(await deps.mesas.regenerarCodigo(actorDeNegocio(req).negocioId, id));
    }),
  );

  // ─────────────────────── Pedidos en el local ───────────────────────

  router.get(
    "/pedidos/pendientes",
    ...cobra,
    manejar(async (req, res) => {
      const { sucursalId } = validar(esquemaFiltroMesas, req.query);
      res.json({ datos: await deps.pedidos.pendientes(actorDeNegocio(req), sucursalId) });
    }),
  );

  router.get(
    "/pedidos/activos",
    ...cobra,
    manejar(async (req, res) => {
      const { sucursalId } = validar(esquemaFiltroMesas, req.query);
      res.json({ datos: await deps.pedidos.activos(actorDeNegocio(req), sucursalId) });
    }),
  );

  for (const accion of ["aceptar", "listo", "descartar"] as const) {
    router.post(
      `/pedidos/:id/${accion}`,
      ...cobra,
      manejar(async (req, res) => {
        const { id } = validar(esquemaId, req.params);
        res.json(await deps.pedidos.cambiar(actorDeNegocio(req), id, accion));
      }),
    );
  }

  /** Cobra con una sola venta todos los pedidos aceptados de la mesa. */
  router.post(
    "/mesas/:id/cobro",
    ...cobra,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const { "idempotency-key": claveIdempotencia } = validar(esquemaClaveCobro, req.headers);
      const { pagos } = validar(esquemaCobroMesa, req.body);
      res
        .status(201)
        .json(await deps.pedidos.cobrarMesa(actorDeNegocio(req), id, { claveIdempotencia, pagos }));
    }),
  );

  // ───────────────────── Público: carta, QR y pedidos ─────────────────────

  router.get(
    "/publico/tiendas/:slug",
    manejar(async (req, res) => {
      const { slug } = validar(esquemaSlug, req.params);
      res.setHeader("Cache-Control", "public, max-age=30");
      res.json(await deps.carta.ver(slug));
    }),
  );

  router.get(
    "/publico/tiendas/:slug/:imagen(logo|portada)",
    manejar(async (req, res) => {
      const { slug } = validar(esquemaSlug, req.params);
      const { imagen } = validar(esquemaImagen, req.params);
      enviarArchivo(res, await deps.carta.imagen(slug, imagen), "public, max-age=3600");
    }),
  );

  router.get(
    "/publico/tiendas/:slug/productos/:id/foto",
    manejar(async (req, res) => {
      const { slug, id } = validar(esquemaArchivoProducto, req.params);
      enviarArchivo(res, await deps.carta.archivoDeProducto(slug, id, "foto"), "public, max-age=3600");
    }),
  );

  router.get(
    "/publico/tiendas/:slug/productos/:id/fotos/:referencia",
    manejar(async (req, res) => {
      const { slug, id, referencia } = validar(esquemaFotoGaleria, req.params);
      enviarArchivo(
        res,
        await deps.carta.fotoDeGaleria(slug, id, referencia),
        "public, max-age=86400, immutable",
      );
    }),
  );

  // Termina en .glb para que los visores de realidad aumentada reconozcan el formato.
  router.get(
    "/publico/tiendas/:slug/productos/:id/modelo.glb",
    manejar(async (req, res) => {
      const { slug, id } = validar(esquemaArchivoProducto, req.params);
      res.setHeader("Access-Control-Allow-Origin", "*");
      enviarArchivo(res, await deps.carta.archivoDeProducto(slug, id, "modelo"), "public, max-age=3600");
    }),
  );

  /** QR de la mesa: entrega el pase de 15 minutos en una cookie y lleva a la carta. */
  router.get(
    "/publico/q/:codigo",
    manejar(async (req, res) => {
      const parametros = esquemaCodigoMesa.safeParse(req.params);
      const resultado = parametros.success ? await deps.pedidos.abrirPase(parametros.data.codigo) : null;

      res.setHeader("Cache-Control", "no-store");
      if (!resultado) {
        res.redirect(302, `${opciones.urlWeb}/`);
        return;
      }
      if (!resultado.token) {
        res.redirect(302, `${opciones.urlWeb}/${resultado.slug}/carta/?mesa=inactiva`);
        return;
      }

      res.cookie(COOKIE_PASE, resultado.token, {
        httpOnly: true,
        secure: opciones.produccion,
        sameSite: "lax",
        path: "/api/v1/publico",
        maxAge: MINUTOS_PASE * 60_000,
      });
      res.redirect(302, `${opciones.urlWeb}/${resultado.slug}/carta/`);
    }),
  );

  router.get(
    "/publico/mesa",
    manejar(async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.json({ pase: await deps.pedidos.estado(req.cookies?.[COOKIE_PASE]) });
    }),
  );

  router.post(
    "/publico/pedidos",
    manejar(async (req, res) => {
      const entrada = validar(esquemaPedido, req.body);
      res.status(201).json(await deps.pedidos.pedir(req.cookies?.[COOKIE_PASE], entrada));
    }),
  );

  return router;
}
