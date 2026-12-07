"use client";

import { ArrowDownToLine, CalendarClock, Camera, PackagePlus, Plus, ScanBarcode } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { inventarioApi, type Lote } from "@/modules/inventario/api";
import { useModuloTienda } from "@/modules/tienda/useModuloTienda";
import { ErrorApi } from "@/shared/api/cliente";
import { fechaLima, formatoFecha, textoVencimiento, unidadCorta } from "@/shared/formato";
import { useAccionRapida } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { sonarAgregar } from "@/shared/sonidos";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Contador, Interruptor, Selector } from "@/shared/ui/Campos";
import { Panel } from "@/shared/ui/Panel";
import { type Categoria, catalogoApi, type DatosProducto, type Producto, type Unidad } from "./api";
import { Escaner } from "./Escaner";
import { FotoProducto } from "./FotoProducto";
import { GaleriaProducto } from "./GaleriaProducto";
import { ModeloProducto } from "./ModeloProducto";

const UNIDADES: { valor: Unidad; texto: string }[] = [
  { valor: "UNIDAD", texto: "Unidad" },
  { valor: "PORCION", texto: "Porción" },
  { valor: "KG", texto: "Kilo" },
  { valor: "OTRO", texto: "Otro (escribir)" },
];

/** Atajos para la fecha de vencimiento del stock inicial. */
const ATAJOS_VENCIMIENTO = [
  { dias: 1, texto: "Mañana" },
  { dias: 3, texto: "3 días" },
  { dias: 7, texto: "1 semana" },
];

/** Grupo de campos con un título pequeño, para leer el formulario por partes. */
function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="font-sans text-xs font-semibold tracking-[0.08em] text-chocolate-500 uppercase">
        {titulo}
      </h3>
      {children}
    </section>
  );
}

interface PropsFormulario {
  abierto: boolean;
  alCerrar: () => void;
  /** Sin producto se registra uno nuevo. */
  producto: Producto | null;
  categorias: Categoria[];
  /** Solo lectura para quien no tiene el permiso de editar el catálogo. */
  soloLectura: boolean;
  alGuardar: () => void;
  alCrearCategoria: () => Promise<void>;
}

const VACIO: DatosProducto = {
  nombre: "",
  descripcion: "",
  categoriaId: "",
  precio: 0,
  unidad: "UNIDAD",
  unidadNombre: "",
  codigoBarras: "",
  perecible: true,
  stockMinimo: 0,
};

/** RF04 · Alta y edición de productos, con foto y código de barras opcional. */
export function FormularioProducto({
  abierto,
  alCerrar,
  producto,
  categorias,
  soloLectura,
  alGuardar,
  alCrearCategoria,
}: PropsFormulario) {
  const avisar = useAvisos();
  const { ubicacion, puede } = useSesion();
  const accion = useAccionRapida();
  const moduloTienda = useModuloTienda();
  const puedeIngresar = puede("inventario.ingresar") && !!ubicacion;
  const archivo = useRef<HTMLInputElement>(null);

  const [datos, setDatos] = useState<DatosProducto>(VACIO);
  const [precioTexto, setPrecioTexto] = useState("");
  const [activo, setActivo] = useState(true);
  const [foto, setFoto] = useState<File | null>(null);
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  const [escaneando, setEscaneando] = useState(false);
  const [nuevaCategoria, setNuevaCategoria] = useState<string | null>(null);
  // Stock inicial (solo al crear): se registra como un ingreso en la ubicación activa.
  const [stockInicial, setStockInicial] = useState(0);
  const [vencimiento, setVencimiento] = useState(fechaLima(3));
  // Al editar: stock actual de la ubicación activa, por lote.
  const [lotes, setLotes] = useState<Lote[] | null>(null);

  // Al abrir, se cargan los datos del producto o se limpia el formulario.
  useEffect(() => {
    if (!abierto) return;

    setDatos(
      producto
        ? {
            nombre: producto.nombre,
            descripcion: producto.descripcion ?? "",
            categoriaId: producto.categoria.id,
            precio: producto.precio,
            unidad: producto.unidad,
            unidadNombre: producto.unidadNombre ?? "",
            codigoBarras: producto.codigoBarras ?? "",
            perecible: producto.perecible,
            stockMinimo: producto.stockMinimo,
          }
        : { ...VACIO, categoriaId: categorias[0]?.id ?? "" },
    );
    setPrecioTexto(producto ? producto.precio.toFixed(2) : "");
    setActivo(producto?.activo ?? true);
    setFoto(null);
    setVistaPrevia(null);
    setErrores({});
    setNuevaCategoria(null);
    setStockInicial(0);
    setVencimiento(fechaLima(3));
  }, [abierto, producto, categorias]);

  // Al abrir un producto, se trae su stock actual en la ubicación activa.
  useEffect(() => {
    setLotes(null);
    if (!abierto || !producto || !ubicacion) return;
    let vigente = true;
    inventarioApi
      .lotes({ ubicacionId: ubicacion.id, productoId: producto.id })
      .then((r) => vigente && setLotes(r.datos))
      .catch(() => vigente && setLotes([]));
    return () => {
      vigente = false;
    };
  }, [abierto, producto, ubicacion]);

  const cambiar = <K extends keyof DatosProducto>(campo: K, valor: DatosProducto[K]) =>
    setDatos((actual) => ({ ...actual, [campo]: valor }));

  function elegirFoto(elegido: File | undefined) {
    if (!elegido) return;
    if (elegido.size > 5 * 1024 * 1024) {
      avisar("La foto debe pesar como máximo 5 MB.", "error");
      return;
    }
    setFoto(elegido);
    setVistaPrevia(URL.createObjectURL(elegido));
  }

  async function crearCategoria() {
    if (!nuevaCategoria?.trim()) return;

    try {
      const creada = await catalogoApi.registrarCategoria(nuevaCategoria.trim());
      await alCrearCategoria();
      cambiar("categoriaId", creada.id);
      setNuevaCategoria(null);
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo crear la categoría.", "error");
    }
  }

  async function guardar() {
    const precio = Number(precioTexto.replace(",", "."));
    const cuerpo = {
      ...datos,
      precio,
      unidadNombre: datos.unidad === "OTRO" ? datos.unidadNombre?.trim() || null : null,
      codigoBarras: datos.codigoBarras || null,
      descripcion: datos.descripcion || null,
    };

    setGuardando(true);
    setErrores({});

    try {
      const guardado = producto
        ? await catalogoApi.editarProducto(producto.id, { ...cuerpo, activo })
        : await catalogoApi.registrarProducto(cuerpo);

      if (foto) await catalogoApi.subirFoto(guardado.id, foto);

      if (!producto && stockInicial > 0 && puedeIngresar && ubicacion) {
        try {
          await inventarioApi.ingreso({
            ubicacionId: ubicacion.id,
            productoId: guardado.id,
            cantidad: stockInicial,
            vencimiento: datos.perecible ? vencimiento : undefined,
            motivo: "Stock inicial",
          });
        } catch (err) {
          avisar(
            `Producto creado, pero el stock no se registró: ${err instanceof ErrorApi ? err.message : "intenta desde Inventario."}`,
            "error",
          );
        }
      }

      sonarAgregar();
      avisar(producto ? "Producto actualizado" : "Producto agregado al catálogo");
      alGuardar();
      alCerrar();
    } catch (err) {
      if (err instanceof ErrorApi) {
        // Los errores de validación se muestran junto a su campo.
        const porCampo = Object.fromEntries(err.detalles.map((d) => [d.campo, d.mensaje]));
        if (err.codigo === "PRECIO_INVALIDO") porCampo.precio = err.message;
        if (err.codigo === "UNIDAD_INVALIDA") porCampo.unidadNombre = err.message;
        if (err.codigo === "CODIGO_INVALIDO" || err.codigo === "CODIGO_EN_USO")
          porCampo.codigoBarras = err.message;
        setErrores(porCampo);
        if (Object.keys(porCampo).length === 0) avisar(err.message, "error");
      }
    } finally {
      setGuardando(false);
    }
  }

  const categoria = categorias.find((c) => c.id === datos.categoriaId)?.nombre ?? "";

  return (
    <>
      <Panel
        abierto={abierto}
        alCerrar={alCerrar}
        titulo={soloLectura ? (producto?.nombre ?? "") : producto ? "Editar producto" : "Nuevo producto"}
        subtitulo={producto ? producto.categoria.nombre : "Aparecerá en todas tus sucursales."}
        pie={
          !soloLectura && (
            <>
              <Boton variante="secundario" onClick={alCerrar} className="flex-1">
                Cancelar
              </Boton>
              <Boton
                onClick={guardar}
                cargando={guardando}
                className="flex-[2]"
                disabled={
                  !datos.nombre.trim() ||
                  !precioTexto ||
                  !datos.categoriaId ||
                  (datos.unidad === "OTRO" && !datos.unidadNombre?.trim()) ||
                  (!producto && stockInicial > 0 && datos.perecible && !vencimiento)
                }
              >
                {producto ? "Guardar cambios" : "Agregar producto"}
              </Boton>
            </>
          )
        }
      >
        <fieldset disabled={soloLectura} className="flex flex-col gap-5">
          {/* Foto */}
          <div className="flex items-center gap-4">
            {vistaPrevia ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={vistaPrevia} alt="" className="size-24 rounded-2xl object-cover" />
            ) : (
              <FotoProducto
                productoId={producto?.id ?? ""}
                tieneFoto={producto?.tieneFoto ?? false}
                categoria={categoria}
                className="size-24 rounded-2xl"
              />
            )}
            {!soloLectura && (
              <div>
                <Boton
                  variante="secundario"
                  tamano="sm"
                  icono={<Camera className="size-4" />}
                  onClick={() => archivo.current?.click()}
                >
                  {producto?.tieneFoto || vistaPrevia ? "Cambiar foto" : "Agregar foto"}
                </Boton>
                <p className="mt-1.5 text-xs text-chocolate-500">JPG, PNG o WebP · hasta 5 MB</p>
              </div>
            )}
            <input
              ref={archivo}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="hidden"
              onChange={(e) => elegirFoto(e.target.files?.[0])}
            />
          </div>

          <Bloque titulo="Datos del producto">
            <Campo
              etiqueta="Nombre"
              placeholder="Ej. Torta de chocolate"
              value={datos.nombre}
              onChange={(e) => cambiar("nombre", e.target.value)}
              error={errores.nombre}
            />

            {nuevaCategoria === null ? (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Selector
                    etiqueta="Categoría"
                    value={datos.categoriaId}
                    onChange={(e) => cambiar("categoriaId", e.target.value)}
                    opciones={categorias.map((c) => ({ valor: c.id, texto: c.nombre }))}
                    vacio={categorias.length === 0 ? "Crea una categoría" : undefined}
                    error={errores.categoriaId}
                  />
                </div>
                {!soloLectura && (
                  <Boton
                    variante="secundario"
                    tamano="icono"
                    aria-label="Crear categoría"
                    title="Crear categoría"
                    onClick={() => setNuevaCategoria("")}
                    className="!size-12"
                  >
                    <Plus className="size-5" />
                  </Boton>
                )}
              </div>
            ) : (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Campo
                    etiqueta="Nueva categoría"
                    autoFocus
                    placeholder="Ej. Postres fríos"
                    value={nuevaCategoria}
                    onChange={(e) => setNuevaCategoria(e.target.value)}
                  />
                </div>
                <Boton onClick={crearCategoria} className="!h-12">
                  Crear
                </Boton>
              </div>
            )}
          </Bloque>

          <Bloque titulo="Venta">
            <div className="grid grid-cols-2 gap-3">
              <Campo
                etiqueta="Precio"
                prefijo="S/"
                inputMode="decimal"
                placeholder="0.00"
                value={precioTexto}
                onChange={(e) => setPrecioTexto(e.target.value.replace(/[^\d.,]/g, ""))}
                error={errores.precio}
              />
              <Selector
                etiqueta="Se vende por"
                value={datos.unidad}
                onChange={(e) => cambiar("unidad", e.target.value as Unidad)}
                opciones={UNIDADES}
              />
            </div>
            {datos.unidad === "OTRO" && (
              <Campo
                etiqueta="Nombre de la unidad"
                ayuda="Así aparecerá en el stock y en las ventas."
                placeholder="Ej. docena, caja, molde"
                maxLength={20}
                autoFocus
                value={datos.unidadNombre ?? ""}
                onChange={(e) => cambiar("unidadNombre", e.target.value)}
                error={errores.unidadNombre}
              />
            )}

            <Campo
              etiqueta="Código de barras"
              ayuda="Opcional. Solo para envasados: gaseosas, velas, galletas."
              inputMode="numeric"
              placeholder="Sin código"
              value={datos.codigoBarras ?? ""}
              onChange={(e) => cambiar("codigoBarras", e.target.value)}
              error={errores.codigoBarras}
              accesorio={
                !soloLectura && (
                  <button
                    type="button"
                    onClick={() => setEscaneando(true)}
                    aria-label="Escanear código"
                    className="grid size-9 place-items-center rounded-[10px] bg-hoja-800 text-crema"
                  >
                    <ScanBarcode className="size-[18px]" />
                  </button>
                )
              }
            />
          </Bloque>

          <Bloque titulo="Control de stock">
            <Contador
              etiqueta="Stock mínimo por sucursal"
              ayuda="Avisaremos cuando quede menos de esta cantidad."
              minimo={0}
              valor={datos.stockMinimo}
              alCambiar={(valor) => cambiar("stockMinimo", Number.isNaN(valor) ? 0 : Math.max(0, valor))}
            />

            <div className="divide-y divide-chocolate-100 rounded-2xl px-4 ring-1 ring-chocolate-100 ring-inset">
              <Interruptor
                etiqueta="Es perecible"
                detalle="Se controla por lotes con fecha de vencimiento"
                activo={datos.perecible}
                alCambiar={(valor) => cambiar("perecible", valor)}
              />
              {producto && (
                <Interruptor
                  etiqueta="Disponible para la venta"
                  detalle="Si lo desactivas, conserva su historial"
                  activo={activo}
                  alCambiar={setActivo}
                />
              )}
            </div>
          </Bloque>

          {/* Al crear: stock con el que empieza en esta ubicación (opcional). */}
          {!producto && puedeIngresar && (
            <Bloque titulo={`Stock inicial en ${ubicacion!.nombre}`}>
              <div className="flex flex-col gap-4 rounded-2xl bg-pistacho-100/40 p-4 ring-1 ring-pistacho-500/20 ring-inset">
                <Contador
                  etiqueta="Cantidad que tienes ahora"
                  ayuda="Opcional. Se registra como un ingreso; luego sumas más desde Inventario."
                  minimo={0}
                  valor={stockInicial}
                  alCambiar={(valor) => setStockInicial(Number.isNaN(valor) ? 0 : Math.max(0, valor))}
                />
                <AnimatePresence initial={false}>
                  {datos.perecible && (
                    <motion.div
                      key="vencimiento"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                      className="overflow-hidden"
                    >
                      <Campo
                        etiqueta="Fecha de vencimiento"
                        type="date"
                        min={fechaLima(0)}
                        ayuda={
                          stockInicial > 0
                            ? "Es la fecha del lote con el que empiezas."
                            : "Se usará cuando indiques una cantidad arriba."
                        }
                        value={vencimiento}
                        onChange={(e) => setVencimiento(e.target.value)}
                      />
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        {ATAJOS_VENCIMIENTO.map((atajo) => (
                          <button
                            key={atajo.dias}
                            type="button"
                            onClick={() => setVencimiento(fechaLima(atajo.dias))}
                            className={`presionable h-9 rounded-full text-[13px] font-semibold ring-1 transition-colors ring-inset ${vencimiento === fechaLima(atajo.dias) ? "bg-cereza-50 text-cereza-700 ring-cereza-200" : "bg-white text-chocolate-700 ring-chocolate-200"}`}
                          >
                            {atajo.texto}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                {stockInicial > 0 && (
                  <p className="flex items-center gap-2 rounded-xl bg-white/80 px-3 py-2.5 text-[13px] text-chocolate-700 ring-1 ring-pistacho-500/20 ring-inset">
                    <PackagePlus className="size-4 shrink-0 text-pistacho-700" />
                    <span>
                      Empiezas con <b className="cifra">{stockInicial}</b>{" "}
                      {unidadCorta(datos.unidad, datos.unidadNombre)}
                      {datos.perecible && vencimiento ? <> · vence el {formatoFecha(vencimiento)}</> : " · sin vencimiento"}
                    </span>
                  </p>
                )}
              </div>
            </Bloque>
          )}

          {/* Al editar, con la tienda virtual contratada: el modelo 3D para la carta. */}
          {producto && !soloLectura && moduloTienda && (
            <Bloque titulo="Tienda virtual">
              <div className="space-y-3">
                <GaleriaProducto producto={producto} alCambiar={alGuardar} />
                <ModeloProducto producto={producto} alCambiar={alGuardar} />
              </div>
            </Bloque>
          )}

          {/* Al editar: stock actual de esta ubicación, con el vencimiento de cada lote. */}
          {producto && ubicacion && (
            <Bloque titulo={`Stock actual en ${ubicacion.nombre}`}>
              <StockActual lotes={lotes} producto={producto} perecible={datos.perecible} />
            </Bloque>
          )}

          {/* Al editar: el stock y los vencimientos van por lote, en Inventario. */}
          {producto && !soloLectura && accion && (
            <div className="flex items-center gap-3 rounded-2xl bg-harina p-4 ring-1 ring-chocolate-100 ring-inset">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-pistacho-100 text-pistacho-700">
                <PackagePlus className="size-5" />
              </span>
              <p className="min-w-0 flex-1 text-sm text-chocolate-600">
                ¿Llegó más? Regístralo con su fecha de vencimiento.
              </p>
              <Boton
                variante="secundario"
                tamano="sm"
                icono={<ArrowDownToLine className="size-4" />}
                onClick={() => {
                  alCerrar();
                  accion.abrir({ tipo: "ingreso", productoId: producto.id });
                }}
              >
                Registrar ingreso
              </Boton>
            </div>
          )}

          <Campo
            etiqueta="Descripción"
            placeholder="Opcional"
            value={datos.descripcion ?? ""}
            onChange={(e) => cambiar("descripcion", e.target.value)}
          />
        </fieldset>
      </Panel>

      <Escaner
        abierto={escaneando}
        alCerrar={() => setEscaneando(false)}
        alLeer={(codigo) => {
          cambiar("codigoBarras", codigo);
          setEscaneando(false);
        }}
      />
    </>
  );
}

/** Stock del producto en la ubicación activa: total y lotes con su vencimiento. */
function StockActual({
  lotes,
  producto,
  perecible,
}: {
  lotes: Lote[] | null;
  producto: Producto;
  perecible: boolean;
}) {
  if (!lotes) return <div className="h-20 animate-pulse rounded-2xl bg-chocolate-100/60" />;

  const unidad = unidadCorta(producto.unidad, producto.unidadNombre);
  const total = lotes.reduce((suma, lote) => suma + lote.cantidad, 0);
  // Lo vencido sigue en el lote, pero no se puede vender: se da de baja en Inventario.
  const vencido = lotes.filter((lote) => lote.estado === "VENCIDO").reduce((suma, lote) => suma + lote.cantidad, 0);
  const disponible = total - vencido;
  const conStock = lotes.filter((lote) => lote.cantidad > 0);
  const tono = (lote: Lote) =>
    lote.estado === "VENCIDO"
      ? "bg-cereza-50 text-cereza-700"
      : lote.estado === "POR_VENCER"
        ? "bg-caramelo-100 text-caramelo-700"
        : "bg-pistacho-100 text-pistacho-700";

  return (
    <div className="overflow-hidden rounded-2xl ring-1 ring-chocolate-100 ring-inset">
      <div className="flex items-center justify-between gap-3 bg-harina px-4 py-3">
        <div>
          <p className="text-[13px] text-chocolate-600">Disponible para vender</p>
          <p className="cifra font-display text-[26px] leading-tight font-semibold text-chocolate-900">
            {disponible} <span className="text-base font-medium text-chocolate-500">{unidad}</span>
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${disponible <= 0 ? "bg-cereza-50 text-cereza-700" : disponible >= producto.stockMinimo ? "bg-pistacho-100 text-pistacho-700" : "bg-caramelo-100 text-caramelo-700"}`}
        >
          {disponible <= 0
            ? vencido > 0
              ? "Todo vencido"
              : "Agotado"
            : disponible >= producto.stockMinimo
              ? "Stock suficiente"
              : "Bajo el mínimo"}
        </span>
      </div>
      {vencido > 0 && (
        <p className="flex items-start gap-2 border-t border-cereza-100 bg-cereza-50 px-4 py-2.5 text-[13px] leading-5 text-cereza-700">
          <CalendarClock className="mt-0.5 size-4 shrink-0" />
          <span>
            <strong className="font-semibold">
              {vencido} {unidad} vencidas
            </strong>{" "}
            no se pueden vender. Dalas de baja en Inventario → Vencimientos.
          </span>
        </p>
      )}
      {perecible && conStock.length > 0 && (
        <ul className="divide-y divide-chocolate-100">
          {conStock.map((lote, i) => (
            <motion.li
              key={lote.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04, duration: 0.2 }}
              className="flex items-center gap-3 px-4 py-2.5 text-sm"
            >
              <CalendarClock className="size-4 shrink-0 text-chocolate-400" />
              <span className="min-w-0 flex-1 text-chocolate-700">
                {lote.vencimiento ? formatoFecha(lote.vencimiento) : "Sin fecha"}
              </span>
              <span className="cifra font-semibold text-chocolate-900">
                {lote.cantidad} {unidad}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${tono(lote)}`}>
                {textoVencimiento(lote.diasParaVencer)}
              </span>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
