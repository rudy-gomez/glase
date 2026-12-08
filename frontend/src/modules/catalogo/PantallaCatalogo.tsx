"use client";

import {
  Barcode,
  Cake,
  CakeSlice,
  Cookie,
  Croissant,
  CupSoda,
  LayoutGrid,
  Plus,
  Rows3,
  SearchX,
  Sparkles,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles, unidadCorta } from "@/shared/formato";
import { useConsulta, useDiferido } from "@/shared/hooks/useConsulta";
import { BotonFlotante } from "@/shared/layout/BotonFlotante";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Buscador } from "@/shared/ui/Buscador";
import { Casilla, SelectorCompacto } from "@/shared/ui/Campos";
import {
  ColumnaOrdenable,
  type Direccion,
  EstadoVacio,
  Filtros,
  Insignia,
  ListaEsqueleto,
  Paginacion,
  Seccion,
  tabla,
} from "@/shared/ui/Elementos";
import { catalogoApi, type OrdenProductos, type Producto } from "./api";
import { Escaner } from "./Escaner";
import { FormularioProducto } from "./FormularioProducto";
import { FotoProducto } from "./FotoProducto";

type Estado = "activos" | "inactivos" | "todos";

/** Ícono según el nombre de la categoría (las categorías las crea cada negocio). */
function iconoCategoria(nombre: string): LucideIcon {
  const n = nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (n.includes("bebida") || n.includes("jugo") || n.includes("cafe")) return CupSoda;
  if (n.includes("bocadit") || n.includes("galleta") || n.includes("alfajor")) return Cookie;
  if (n.includes("decora") || n.includes("vela")) return Sparkles;
  if (n.includes("pan")) return Croissant;
  if (n.includes("porci")) return CakeSlice;
  if (n.includes("torta") || n.includes("pastel") || n.includes("postre")) return Cake;
  return Tag;
}

function PastillaCategoria({ nombre }: { nombre: string }) {
  const Icono = iconoCategoria(nombre);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-cereza-50 px-3 py-1 text-[13px] font-medium text-chocolate-800 ring-1 ring-cereza-100 ring-inset">
      <Icono className="size-3.5 text-cereza-600" />
      {nombre}
    </span>
  );
}

/** RF04 · Productos de la tienda o almacén elegido arriba: cada ubicación tiene su propio catálogo. */
export function PantallaCatalogo() {
  const { puede, ubicacion } = useSesion();
  const avisar = useAvisos();
  const gestiona = puede("catalogo.gestionar");

  const [buscar, setBuscar] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [estado, setEstado] = useState<Estado>("activos");
  const [orden, setOrden] = useState<OrdenProductos>("nombre");
  const [direccion, setDireccion] = useState<Direccion>("asc");
  const [pagina, setPagina] = useState(1);
  const [vistaTabla, setVistaTabla] = useState(true);
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [editando, setEditando] = useState<Producto | null>(null);
  const [formularioAbierto, setFormularioAbierto] = useState(false);
  const [escaneando, setEscaneando] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  // Cambia al guardar, para que las fotos nuevas no salgan de la caché del navegador.
  const [version, setVersion] = useState(0);

  const texto = useDiferido(buscar);
  const porPagina = vistaTabla ? 15 : 12;

  const categorias = useConsulta(() => catalogoApi.categorias(ubicacion?.id), [ubicacion?.id, version]);
  const productos = useConsulta(
    ubicacion
      ? () =>
          catalogoApi.productos({
            ubicacionId: ubicacion.id,
            buscar: texto,
            categoriaId,
            activo: estado === "todos" ? undefined : estado === "activos",
            incluirInactivos: estado === "todos",
            orden,
            direccion,
            pagina,
            porPagina,
          })
      : null,
    [ubicacion?.id, texto, categoriaId, estado, orden, direccion, pagina, porPagina, version],
  );

  const reiniciar =
    <T,>(fijar: (valor: T) => void) =>
    (valor: T) => {
      fijar(valor);
      setPagina(1);
      setSeleccion(new Set());
    };

  const abrir = (producto: Producto | null) => {
    setEditando(producto);
    setFormularioAbierto(true);
  };

  function ordenarPor(columna: OrdenProductos) {
    if (orden === columna) setDireccion(direccion === "asc" ? "desc" : "asc");
    else {
      setOrden(columna);
      setDireccion("asc");
    }
    setPagina(1);
  }

  const buscarPorCodigo = useCallback(
    async (codigo: string) => {
      setEscaneando(false);
      try {
        const producto = await catalogoApi.porCodigo(codigo, ubicacion?.id);
        setBuscar("");
        abrir(producto);
      } catch (err) {
        avisar(
          err instanceof ErrorApi && err.estado === 404
            ? "Ningún producto tiene ese código."
            : "No se pudo buscar.",
          "error",
        );
      }
    },
    [avisar, ubicacion?.id],
  );

  /** Activa o desactiva varios productos a la vez (cada uno es su propia edición en el servidor). */
  async function cambiarActivo(activo: boolean) {
    setAplicando(true);
    const ids = [...seleccion];
    const resultados = await Promise.allSettled(ids.map((id) => catalogoApi.editarProducto(id, { activo })));
    const correctos = resultados.filter((r) => r.status === "fulfilled").length;

    avisar(
      `${correctos} ${correctos === 1 ? "producto" : "productos"} ${activo ? "activados" : "desactivados"}`,
    );
    if (correctos < ids.length) avisar("Algunos productos no se pudieron actualizar.", "error");

    setSeleccion(new Set());
    setVersion((v) => v + 1);
    setAplicando(false);
  }

  const lista = productos.datos;
  const idsPagina = lista?.datos.map((p) => p.id) ?? [];
  const todosMarcados = idsPagina.length > 0 && idsPagina.every((id) => seleccion.has(id));
  const algunoMarcado = idsPagina.some((id) => seleccion.has(id));
  const totalCatalogo = categorias.datos?.datos.reduce((suma, c) => suma + c.productos, 0) ?? 0;

  return (
    <>
      {/* Banda superior con foto de fondo, como en Inicio e Inventario. */}
      <section className="inicio-cabecera -mx-4 -mt-5 mb-6 sm:-mx-6 lg:-mx-10 lg:-mt-9">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-start justify-between gap-4 px-4 pt-6 pb-7 sm:px-6 lg:px-10 lg:pt-9 lg:pb-10">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <h1 className="font-display text-[32px] leading-tight font-semibold tracking-[-0.04em] lg:text-[44px]">
              Catálogo
            </h1>
            <p className="mt-1 text-sm text-chocolate-600 lg:text-[15px]">
              Productos, precios y fotos de {ubicacion?.nombre ?? "esta ubicación"}.
            </p>
            <span className="mt-3 block h-[3px] w-14 rounded-full bg-cereza-500/80" />
          </motion.div>
          {gestiona && (
            <Boton
              className="hidden lg:inline-flex"
              tamano="lg"
              icono={<Plus className="size-[18px]" />}
              onClick={() => abrir(null)}
            >
              Nuevo producto
            </Boton>
          )}
        </div>
      </section>

      {/* Barra de búsqueda y filtros */}
      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Buscador
            valor={buscar}
            alCambiar={reiniciar(setBuscar)}
            etiqueta="Buscar en el catálogo"
            placeholder="Buscar por nombre o código"
            alEscanear={() => setEscaneando(true)}
            alIngresarCodigo={buscarPorCodigo}
          />
          <div className="flex gap-2">
            {gestiona && (
              <SelectorCompacto
                etiqueta="Estado de los productos"
                className="flex-1"
                value={estado}
                onChange={(e) => reiniciar(setEstado)(e.target.value as Estado)}
                opciones={[
                  { valor: "activos", texto: "Activos" },
                  { valor: "inactivos", texto: "Inactivos" },
                  { valor: "todos", texto: "Todos" },
                ]}
              />
            )}
            <SelectorCompacto
              etiqueta="Ordenar por"
              className="flex-1 lg:hidden"
              value={`${orden}:${direccion}`}
              onChange={(e) => {
                const [o, d] = e.target.value.split(":") as [OrdenProductos, Direccion];
                setOrden(o);
                setDireccion(d);
                setPagina(1);
              }}
              opciones={[
                { valor: "nombre:asc", texto: "Nombre (A–Z)" },
                { valor: "precio:asc", texto: "Precio: menor a mayor" },
                { valor: "precio:desc", texto: "Precio: mayor a menor" },
                { valor: "reciente:desc", texto: "Agregados recientemente" },
              ]}
            />
            <div
              className="hidden rounded-[10px] p-0.5 ring-1 ring-chocolate-200 ring-inset lg:flex"
              role="radiogroup"
              aria-label="Vista"
            >
              {[
                { valor: true, icono: Rows3, texto: "Tabla" },
                { valor: false, icono: LayoutGrid, texto: "Galería" },
              ].map(({ valor, icono: Icono, texto: nombre }) => (
                <button
                  key={nombre}
                  type="button"
                  role="radio"
                  aria-checked={vistaTabla === valor}
                  aria-label={nombre}
                  title={nombre}
                  onClick={() => reiniciar(setVistaTabla)(valor)}
                  className={`grid size-9 place-items-center rounded-lg transition-colors ${vistaTabla === valor ? "bg-hoja-800 text-crema" : "text-chocolate-500 hover:text-chocolate-900"}`}
                >
                  <Icono className="size-[18px]" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <Filtros
          id="categorias"
          etiqueta="Categoría"
          valor={categoriaId}
          alCambiar={reiniciar(setCategoriaId)}
          opciones={[
            { valor: "", texto: "Todas", cuenta: totalCatalogo },
            ...(categorias.datos?.datos ?? []).map((c) => ({
              valor: c.id,
              texto: c.nombre,
              cuenta: c.productos,
            })),
          ]}
        />
      </div>

      <Seccion sinRelleno>
        {!lista && productos.cargando ? (
          <ListaEsqueleto filas={6} />
        ) : !lista || lista.datos.length === 0 ? (
          buscar || categoriaId || estado !== "activos" ? (
            <EstadoVacio
              icono={<SearchX />}
              titulo="Sin resultados"
              texto="Prueba con otro nombre o cambia los filtros."
            />
          ) : (
            <EstadoVacio
              icono={<CakeSlice />}
              titulo="Tu catálogo está vacío"
              texto="Agrega tus tortas, porciones y bocaditos para empezar a controlar su stock."
              accion={gestiona && <Boton onClick={() => abrir(null)}>Agregar el primero</Boton>}
            />
          )
        ) : (
          <>
            {/* Galería: siempre en el celular; en escritorio, si se elige */}
            <ul
              className={`grid grid-cols-2 gap-3 p-3 sm:grid-cols-3 sm:p-4 ${vistaTabla ? "lg:hidden" : "lg:grid-cols-4 lg:gap-4 lg:p-6 xl:grid-cols-5"}`}
            >
              {lista.datos.map((producto) => (
                <li key={producto.id}>
                  <button
                    type="button"
                    onClick={() => abrir(producto)}
                    className={`presionable group flex w-full flex-col overflow-hidden rounded-2xl bg-superficie text-left ring-1 ring-chocolate-100 transition-shadow ring-inset hover:shadow-[var(--shadow-panel)] ${producto.activo ? "" : "opacity-55"}`}
                  >
                    <FotoProducto
                      productoId={producto.id}
                      tieneFoto={producto.tieneFoto}
                      categoria={producto.categoria.nombre}
                      version={version}
                      className="aspect-[4/3] w-full rounded-none"
                    />
                    <div className="flex flex-1 flex-col p-3">
                      <p className="line-clamp-2 text-[15px] leading-snug font-medium">{producto.nombre}</p>
                      <p className="mt-0.5 text-xs text-chocolate-500">{producto.categoria.nombre}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <p className="cifra font-display text-lg font-semibold text-chocolate-900">
                          {formatoSoles(producto.precio)}
                        </p>
                        {producto.codigoBarras && (
                          <Barcode className="size-4 text-chocolate-400" aria-label="Con código de barras" />
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            {/* Tabla: escritorio */}
            {vistaTabla && (
              <div className={`hidden lg:block ${tabla.contenedor}`}>
                <table className={tabla.tabla}>
                  <thead className={tabla.encabezado}>
                    <tr>
                      {gestiona && (
                        <th scope="col" className="w-10">
                          <Casilla
                            marcada={todosMarcados}
                            indeterminada={!todosMarcados && algunoMarcado}
                            alCambiar={(marcar) => {
                              const nueva = new Set(seleccion);
                              idsPagina.forEach((id) => (marcar ? nueva.add(id) : nueva.delete(id)));
                              setSeleccion(nueva);
                            }}
                            etiqueta="Seleccionar los productos de esta página"
                          />
                        </th>
                      )}
                      <th scope="col" className="w-10">
                        #
                      </th>
                      <ColumnaOrdenable
                        texto="Producto"
                        activa={orden === "nombre"}
                        direccion={direccion}
                        alOrdenar={() => ordenarPor("nombre")}
                      />
                      <ColumnaOrdenable
                        texto="Categoría"
                        activa={orden === "categoria"}
                        direccion={direccion}
                        alOrdenar={() => ordenarPor("categoria")}
                      />
                      <th scope="col">Código de barras</th>
                      <th scope="col" className="text-right">
                        Mínimo
                      </th>
                      <ColumnaOrdenable
                        texto="Precio"
                        alinear="derecha"
                        activa={orden === "precio"}
                        direccion={direccion}
                        alOrdenar={() => ordenarPor("precio")}
                      />
                      <th scope="col" className="text-right">
                        Estado
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.datos.map((producto, i) => (
                      <tr
                        key={producto.id}
                        onClick={() => abrir(producto)}
                        className={`${tabla.fila} ${seleccion.has(producto.id) ? "bg-cereza-50/60" : ""}`}
                      >
                        {gestiona && (
                          <td>
                            <Casilla
                              marcada={seleccion.has(producto.id)}
                              alCambiar={(marcar) => {
                                const nueva = new Set(seleccion);
                                if (marcar) nueva.add(producto.id);
                                else nueva.delete(producto.id);
                                setSeleccion(nueva);
                              }}
                              etiqueta={`Seleccionar ${producto.nombre}`}
                            />
                          </td>
                        )}
                        <td className={tabla.numero}>{(lista.pagina - 1) * lista.porPagina + i + 1}</td>
                        <td>
                          <div className="flex items-center gap-3">
                            <FotoProducto
                              productoId={producto.id}
                              tieneFoto={producto.tieneFoto}
                              categoria={producto.categoria.nombre}
                              version={version}
                              className="size-12 rounded-xl"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{producto.nombre}</p>
                              <p className="text-sm text-chocolate-500">
                                Por {unidadCorta(producto.unidad, producto.unidadNombre)} ·{" "}
                                {producto.perecible ? "perecible" : "no perecible"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td>
                          <PastillaCategoria nombre={producto.categoria.nombre} />
                        </td>
                        <td className="font-mono text-sm text-chocolate-500">
                          {producto.codigoBarras ?? "—"}
                        </td>
                        <td className="cifra text-right text-chocolate-600">{producto.stockMinimo}</td>
                        <td className="cifra text-right font-display text-[17px] font-semibold">
                          {formatoSoles(producto.precio)}
                        </td>
                        <td className="text-right">
                          {producto.activo ? (
                            <Insignia tono="exito" punto>
                              Activo
                            </Insignia>
                          ) : (
                            <Insignia>Inactivo</Insignia>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <Paginacion {...lista} nombre="productos" alCambiar={setPagina} />
          </>
        )}
      </Seccion>

      {/* Barra de acciones de la selección múltiple */}
      <AnimatePresence>
        {seleccion.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-2xl bg-hoja-800 py-2 pr-2 pl-4 text-crema shadow-[var(--shadow-flotante)] lg:ml-[132px]"
          >
            <span className="mr-2 text-sm font-medium">
              {seleccion.size} {seleccion.size === 1 ? "seleccionado" : "seleccionados"}
            </span>
            <Boton variante="secundario" tamano="sm" cargando={aplicando} onClick={() => cambiarActivo(true)}>
              Activar
            </Boton>
            <Boton variante="principal" tamano="sm" cargando={aplicando} onClick={() => cambiarActivo(false)}>
              Desactivar
            </Boton>
            <Boton
              variante="fantasma"
              tamano="sm"
              className="!text-crema/70 hover:!bg-white/10"
              onClick={() => setSeleccion(new Set())}
            >
              Cancelar
            </Boton>
          </motion.div>
        )}
      </AnimatePresence>

      {gestiona && (
        <BotonFlotante icono={<Plus className="size-5" />} texto="Producto" alPulsar={() => abrir(null)} />
      )}

      <FormularioProducto
        abierto={formularioAbierto}
        alCerrar={() => setFormularioAbierto(false)}
        producto={editando}
        categorias={categorias.datos?.datos ?? []}
        soloLectura={!gestiona}
        alGuardar={() => setVersion((v) => v + 1)}
        alCrearCategoria={categorias.recargar}
      />

      <Escaner abierto={escaneando} alCerrar={() => setEscaneando(false)} alLeer={buscarPorCodigo} />
    </>
  );
}
