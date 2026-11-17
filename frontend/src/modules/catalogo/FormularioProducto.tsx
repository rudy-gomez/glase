"use client";

import { Camera, Plus, ScanBarcode } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Contador, Interruptor, Selector } from "@/shared/ui/Campos";
import { Panel } from "@/shared/ui/Panel";
import { type Categoria, catalogoApi, type DatosProducto, type Producto, type Unidad } from "./api";
import { Escaner } from "./Escaner";
import { FotoProducto } from "./FotoProducto";

const UNIDADES: { valor: Unidad; texto: string }[] = [
  { valor: "UNIDAD", texto: "Unidad" },
  { valor: "PORCION", texto: "Porción" },
  { valor: "KG", texto: "Kilo" },
];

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
  }, [abierto, producto, categorias]);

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

      avisar(producto ? "Producto actualizado" : "Producto agregado al catálogo");
      alGuardar();
      alCerrar();
    } catch (err) {
      if (err instanceof ErrorApi) {
        // Los errores de validación se muestran junto a su campo.
        const porCampo = Object.fromEntries(err.detalles.map((d) => [d.campo, d.mensaje]));
        if (err.codigo === "PRECIO_INVALIDO") porCampo.precio = err.message;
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
                disabled={!datos.nombre.trim() || !precioTexto || !datos.categoriaId}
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
                  className="grid size-9 place-items-center rounded-[10px] bg-chocolate-900 text-crema"
                >
                  <ScanBarcode className="size-[18px]" />
                </button>
              )
            }
          />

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
