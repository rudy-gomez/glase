import { Router } from "express";
import multer from "multer";
import { manejar } from "../../../shared/http/async";
import { esquemaId, validar } from "../../../shared/http/validar";
import { type Seguridad, actorDeNegocio } from "../../acceso";
import type { BuscarProductos } from "../aplicacion/buscar-productos";
import type { EditarProducto } from "../aplicacion/editar-producto";
import type { CategoriaRepository } from "../aplicacion/puertos";
import type { RegistrarCategoria, RegistrarProducto } from "../aplicacion/registrar-producto";
import type { GestionarGaleria, GestionarModelo, ObtenerFoto, SubirFoto } from "../aplicacion/subir-foto";
import { TAMANO_MAXIMO_IMAGEN } from "../dominio/imagen";
import { TAMANO_MAXIMO_MODELO } from "../dominio/modelo3d";
import {
  esquemaCodigo,
  esquemaEdicionProducto,
  esquemaFotoGaleria,
  esquemaListaProductos,
  esquemaNuevaCategoria,
  esquemaNuevoProducto,
} from "./catalogo.schemas";

export interface DependenciasCatalogo {
  registrarProducto: RegistrarProducto;
  editarProducto: EditarProducto;
  buscarProductos: BuscarProductos;
  registrarCategoria: RegistrarCategoria;
  subirFoto: SubirFoto;
  obtenerFoto: ObtenerFoto;
  galeria: GestionarGaleria;
  modelo: GestionarModelo;
  categorias: CategoriaRepository;
}

// La foto se recibe en memoria con un límite; el dominio valida el contenido.
const recibirFoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: TAMANO_MAXIMO_IMAGEN, files: 1 },
});

const recibirModelo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: TAMANO_MAXIMO_MODELO, files: 1 },
});

export function crearRutasCatalogo(deps: DependenciasCatalogo, seguridad: Seguridad) {
  const router = Router();
  const { requiereSesion, requiereNegocio, requierePermiso } = seguridad;
  const delNegocio = [requiereSesion, requiereNegocio];
  const gestiona = [...delNegocio, requierePermiso("catalogo.gestionar")];

  // ─────────────────────────── Categorías ───────────────────────────

  router.get(
    "/categorias",
    ...delNegocio,
    manejar(async (req, res) => {
      res.json({ datos: await deps.categorias.listar(actorDeNegocio(req).negocioId) });
    }),
  );

  router.post(
    "/categorias",
    ...gestiona,
    manejar(async (req, res) => {
      const { nombre } = validar(esquemaNuevaCategoria, req.body);
      res.status(201).json(await deps.registrarCategoria.ejecutar(actorDeNegocio(req).negocioId, nombre));
    }),
  );

  // ──────────────────────────── Productos ────────────────────────────

  router.get(
    "/productos",
    ...delNegocio,
    manejar(async (req, res) => {
      const { pagina, porPagina, ...filtro } = validar(esquemaListaProductos, req.query);
      res.json(
        await deps.buscarProductos.listar(actorDeNegocio(req).negocioId, filtro, { pagina, porPagina }),
      );
    }),
  );

  // Va antes de /productos/:id para que "codigo" no se tome como un id.
  router.get(
    "/productos/codigo/:codigo",
    ...delNegocio,
    manejar(async (req, res) => {
      const { codigo } = validar(esquemaCodigo, req.params);
      res.json(await deps.buscarProductos.porCodigo(actorDeNegocio(req).negocioId, codigo));
    }),
  );

  router.get(
    "/productos/:id",
    ...delNegocio,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      res.json(await deps.buscarProductos.porId(actorDeNegocio(req).negocioId, id));
    }),
  );

  router.post(
    "/productos",
    ...gestiona,
    manejar(async (req, res) => {
      const datos = validar(esquemaNuevoProducto, req.body);
      res.status(201).json(await deps.registrarProducto.ejecutar(actorDeNegocio(req).negocioId, datos));
    }),
  );

  router.patch(
    "/productos/:id",
    ...gestiona,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const cambios = validar(esquemaEdicionProducto, req.body);

      res.json(await deps.editarProducto.ejecutar(actorDeNegocio(req).negocioId, id, cambios));
    }),
  );

  // ───────────────────────────── Fotos ─────────────────────────────

  router.put(
    "/productos/:id/foto",
    ...gestiona,
    recibirFoto.single("foto"),
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const contenido = req.file?.buffer ?? Buffer.alloc(0);

      res.json(await deps.subirFoto.ejecutar(actorDeNegocio(req).negocioId, id, contenido));
    }),
  );

  router.get(
    "/productos/:id/foto",
    ...delNegocio,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const foto = await deps.obtenerFoto.ejecutar(actorDeNegocio(req).negocioId, id);

      // Caché privada del navegador: la foto es de este negocio.
      res.setHeader("Cache-Control", "private, max-age=3600");
      res.type(foto.tipo).send(foto.contenido);
    }),
  );

  // ─────────────────────────── Galería ───────────────────────────

  router.post(
    "/productos/:id/fotos",
    ...gestiona,
    recibirFoto.single("foto"),
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const contenido = req.file?.buffer ?? Buffer.alloc(0);

      res.status(201).json(await deps.galeria.agregar(actorDeNegocio(req).negocioId, id, contenido));
    }),
  );

  router.delete(
    "/productos/:id/fotos/:referencia",
    ...gestiona,
    manejar(async (req, res) => {
      const { id, referencia } = validar(esquemaFotoGaleria, req.params);
      res.json(await deps.galeria.quitar(actorDeNegocio(req).negocioId, id, referencia));
    }),
  );

  router.get(
    "/productos/:id/fotos/:referencia",
    ...delNegocio,
    manejar(async (req, res) => {
      const { id, referencia } = validar(esquemaFotoGaleria, req.params);
      const foto = await deps.galeria.obtener(actorDeNegocio(req).negocioId, id, referencia);

      // Cada referencia es una foto distinta: no cambia nunca.
      res.setHeader("Cache-Control", "private, max-age=86400, immutable");
      res.type(foto.tipo).send(foto.contenido);
    }),
  );

  // ─────────────────────────── Modelo 3D ───────────────────────────

  router.put(
    "/productos/:id/modelo",
    ...gestiona,
    recibirModelo.single("modelo"),
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const contenido = req.file?.buffer ?? Buffer.alloc(0);

      res.json(await deps.modelo.subir(actorDeNegocio(req).negocioId, id, contenido));
    }),
  );

  router.delete(
    "/productos/:id/modelo",
    ...gestiona,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      res.json(await deps.modelo.quitar(actorDeNegocio(req).negocioId, id));
    }),
  );

  router.get(
    "/productos/:id/modelo",
    ...delNegocio,
    manejar(async (req, res) => {
      const { id } = validar(esquemaId, req.params);
      const modelo = await deps.modelo.obtener(actorDeNegocio(req).negocioId, id);

      res.setHeader("Cache-Control", "private, max-age=3600");
      res.type(modelo.tipo).send(modelo.contenido);
    }),
  );

  return router;
}
