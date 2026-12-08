"use client";

import { ArrowDownToLine, ArrowUpFromLine, Check, RefreshCcw, ScanBarcode, Search } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { catalogoApi, type Producto } from "@/modules/catalogo/api";
import { Escaner } from "@/modules/catalogo/Escaner";
import { FotoProducto } from "@/modules/catalogo/FotoProducto";
import { ErrorApi } from "@/shared/api/cliente";
import { fechaLima, formatoSoles } from "@/shared/formato";
import { useConsulta, useDiferido } from "@/shared/hooks/useConsulta";
import type { TipoOperacion } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Contador } from "@/shared/ui/Campos";
import { Panel } from "@/shared/ui/Panel";
import { inventarioApi } from "./api";

const OPERACIONES = {
  ingreso: {
    titulo: "Registrar ingreso",
    corto: "Ingreso",
    ayuda: "Llegó producción o compra",
    icono: ArrowDownToLine,
    activo:
      "bg-pistacho-100/80 text-pistacho-700 ring-2 ring-pistacho-500 shadow-[0_10px_24px_-14px_rgb(46_154_107/0.6)]",
    permiso: "inventario.ingresar",
    motivos: ["Producción del día", "Compra a proveedor", "Devolución"],
  },
  merma: {
    titulo: "Registrar merma",
    corto: "Merma",
    ayuda: "Algo se perdió o dañó",
    icono: ArrowUpFromLine,
    activo:
      "bg-cereza-50 text-cereza-700 ring-2 ring-cereza-500 shadow-[0_10px_24px_-14px_rgb(185_83_31/0.6)]",
    permiso: "inventario.merma",
    motivos: ["Caída o daño", "Mal estado", "Degustación", "Error de producción"],
  },
  ajuste: {
    titulo: "Ajustar por conteo",
    corto: "Ajuste",
    ayuda: "El conteo no coincide",
    icono: RefreshCcw,
    activo:
      "bg-arandano-100/70 text-arandano-600 ring-2 ring-arandano-600 shadow-[0_10px_24px_-14px_rgb(75_88_196/0.6)]",
    permiso: "inventario.ajustar",
    motivos: ["Conteo de cierre", "Conteo semanal", "Corrección de registro"],
  },
} as const;

const ATAJOS_VENCIMIENTO = [
  { dias: 1, texto: "Mañana" },
  { dias: 2, texto: "2 días" },
  { dias: 3, texto: "3 días" },
  { dias: 7, texto: "1 semana" },
];

interface PropsFormulario {
  abierto: boolean;
  alCerrar: () => void;
  tipoInicial: TipoOperacion;
  /** Si se abre desde un producto, ya viene elegido. */
  productoInicial?: string | null;
  alRegistrar: () => void;
}

/** RF06 · Ingreso, merma o ajuste en tres pasos: qué, cuánto y por qué. */
export function FormularioMovimiento({
  abierto,
  alCerrar,
  tipoInicial,
  productoInicial,
  alRegistrar,
}: PropsFormulario) {
  const { ubicacion, puede } = useSesion();
  const avisar = useAvisos();

  const [tipo, setTipo] = useState<TipoOperacion>(tipoInicial);
  const [producto, setProducto] = useState<Producto | null>(null);
  const [cantidad, setCantidad] = useState(1);
  const [sumar, setSumar] = useState(true);
  const [vencimiento, setVencimiento] = useState(fechaLima(2));
  const [motivo, setMotivo] = useState("");
  const [buscar, setBuscar] = useState("");
  const [escaneando, setEscaneando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const permitidas = (Object.keys(OPERACIONES) as TipoOperacion[]).filter((t) =>
    puede(OPERACIONES[t].permiso),
  );

  // Cada apertura empieza limpia, con el tipo y producto que se pidieron.
  useEffect(() => {
    if (!abierto) return;

    setTipo(permitidas.includes(tipoInicial) ? tipoInicial : (permitidas[0] ?? "ingreso"));
    setProducto(null);
    setCantidad(1);
    setSumar(true);
    setVencimiento(fechaLima(2));
    setMotivo("");
    setBuscar("");

    if (productoInicial) {
      catalogoApi
        .producto(productoInicial)
        .then(setProducto)
        .catch(() => setProducto(null));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, tipoInicial, productoInicial]);

  const texto = useDiferido(buscar, 200);
  const resultados = useConsulta(
    abierto && !producto && ubicacion
      ? () => catalogoApi.productos({ ubicacionId: ubicacion.id, buscar: texto, porPagina: 8 })
      : null,
    [abierto, producto, texto, ubicacion?.id],
  );

  // Stock en esta ubicación de los productos listados, para elegir con información.
  const stock = useConsulta(
    abierto && !producto && ubicacion
      ? () => inventarioApi.existencias({ ubicacionId: ubicacion.id, buscar: texto, porPagina: 50 })
      : null,
    [abierto, producto, texto, ubicacion?.id],
  );
  const disponible = new Map((stock.datos?.datos ?? []).map((e) => [e.producto.id, e]));

  const config = OPERACIONES[tipo];
  const entra = tipo === "ingreso" || (tipo === "ajuste" && sumar);
  const pideVencimiento = Boolean(producto?.perecible) && entra;
  const pideMotivo = tipo !== "ingreso";
  const listo =
    producto &&
    cantidad > 0 &&
    (!pideMotivo || motivo.trim().length >= 3) &&
    (!pideVencimiento || vencimiento);

  async function porCodigo(codigo: string) {
    setEscaneando(false);
    try {
      setProducto(await catalogoApi.porCodigo(codigo, ubicacion?.id));
    } catch {
      avisar("Ningún producto tiene ese código.", "error");
    }
  }

  async function registrar() {
    if (!producto || !ubicacion) return;
    setGuardando(true);

    const base = { ubicacionId: ubicacion.id, productoId: producto.id };
    const fecha = pideVencimiento ? vencimiento : undefined;

    try {
      if (tipo === "ingreso") {
        await inventarioApi.ingreso({ ...base, cantidad, vencimiento: fecha, motivo: motivo || undefined });
      } else if (tipo === "merma") {
        await inventarioApi.merma({ ...base, cantidad, motivo });
      } else {
        await inventarioApi.ajuste({
          ...base,
          cantidad: sumar ? cantidad : -cantidad,
          vencimiento: fecha,
          motivo,
        });
      }

      avisar(`${config.corto} registrado: ${cantidad} × ${producto.nombre}`);
      alRegistrar();
      alCerrar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo registrar.", "error");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <Panel
        abierto={abierto}
        alCerrar={alCerrar}
        titulo={config.titulo}
        subtitulo={ubicacion ? `En ${ubicacion.nombre}` : undefined}
        pie={
          <>
            <Boton tamano="lg" variante="secundario" className="w-2/5" onClick={alCerrar}>
              Cancelar
            </Boton>
            <Boton
              tamano="lg"
              className="flex-1"
              onClick={registrar}
              cargando={guardando}
              disabled={!listo}
              icono={<Check className="size-5" />}
            >
              Guardar {config.corto.toLowerCase()}
            </Boton>
          </>
        }
      >
        <div className="flex flex-col gap-6">
          {/* 1 · Tipo de operación */}
          {permitidas.length > 1 && (
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tipo de registro">
              {permitidas.map((opcion) => {
                const { icono: Icono, corto, ayuda, activo: estiloActivo } = OPERACIONES[opcion];
                const activo = opcion === tipo;
                return (
                  <button
                    key={opcion}
                    type="button"
                    role="radio"
                    aria-checked={activo}
                    onClick={() => setTipo(opcion)}
                    className={`presionable flex flex-col items-start gap-2 rounded-2xl p-3 text-left ring-inset transition-all duration-200 ${activo ? estiloActivo : "bg-white ring-1 ring-chocolate-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-panel)]"}`}
                  >
                    <Icono className={`size-5 ${activo ? "" : "text-chocolate-500"}`} strokeWidth={2.2} />
                    <span>
                      <span
                        className={`block text-[15px] font-semibold ${activo ? "" : "text-chocolate-900"}`}
                      >
                        {corto}
                      </span>
                      <span className="hidden text-xs leading-snug text-chocolate-500 sm:block">{ayuda}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 2 · Producto */}
          {producto ? (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-3 rounded-2xl bg-harina p-3 ring-1 ring-chocolate-100 ring-inset"
            >
              <FotoProducto
                productoId={producto.id}
                tieneFoto={producto.tieneFoto}
                categoria={producto.categoria.nombre}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{producto.nombre}</p>
                <p className="text-sm text-chocolate-500">
                  {producto.categoria.nombre} · {formatoSoles(producto.precio)}
                </p>
              </div>
              {!productoInicial && (
                <Boton variante="fantasma" tamano="sm" onClick={() => setProducto(null)}>
                  Cambiar
                </Boton>
              )}
            </motion.div>
          ) : (
            <div className="flex flex-col gap-2">
              <label htmlFor="buscar-producto" className="text-sm font-semibold text-chocolate-800">
                Producto
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-chocolate-400" />
                  <input
                    id="buscar-producto"
                    value={buscar}
                    onChange={(e) => setBuscar(e.target.value)}
                    onKeyDown={(e) => {
                      const limpio = buscar.replace(/[\s-]/g, "");
                      if (e.key === "Enter" && /^\d{8,14}$/.test(limpio)) void porCodigo(limpio);
                    }}
                    placeholder="Nombre o código de barras"
                    className="h-12 w-full rounded-[var(--radius-control)] bg-superficie pr-3 pl-10 ring-1 ring-chocolate-200 ring-inset focus:ring-2 focus:ring-cereza-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setEscaneando(true)}
                  aria-label="Escanear código de barras"
                  className="presionable grid size-12 place-items-center rounded-[var(--radius-control)] bg-hoja-100 text-hoja-800 ring-1 ring-hoja-700/20 ring-inset hover:bg-hoja-100/70"
                >
                  <ScanBarcode className="size-5" />
                </button>
              </div>

              <ul className="flex max-h-64 flex-col overflow-y-auto rounded-2xl bg-white p-1.5 shadow-[var(--shadow-panel)] ring-1 ring-chocolate-100">
                {(resultados.datos?.datos ?? []).map((opcion) => (
                  <li key={opcion.id}>
                    <button
                      type="button"
                      onClick={() => setProducto(opcion)}
                      className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-harina active:bg-chocolate-100"
                    >
                      <FotoProducto
                        productoId={opcion.id}
                        tieneFoto={opcion.tieneFoto}
                        categoria={opcion.categoria.nombre}
                        className="size-10"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{opcion.nombre}</span>
                        <span className="block text-sm text-chocolate-500">{opcion.categoria.nombre}</span>
                      </span>
                      {disponible.has(opcion.id) && (
                        <span
                          className={`cifra shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                            disponible.get(opcion.id)!.estado === "AGOTADO"
                              ? "bg-cereza-100 text-cereza-700"
                              : disponible.get(opcion.id)!.estado === "BAJO_MINIMO"
                                ? "bg-caramelo-100 text-caramelo-700"
                                : "bg-chocolate-100 text-chocolate-700"
                          }`}
                        >
                          Stock: {disponible.get(opcion.id)!.disponible}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
                {resultados.datos && resultados.datos.datos.length === 0 && (
                  <li className="px-2 py-3 text-sm text-chocolate-500">
                    Ningún producto coincide con «{buscar}».
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* 3 · Cantidad, vencimiento y motivo */}
          {producto && (
            <>
              {tipo === "ajuste" && (
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Resultado del conteo">
                  {[
                    { valor: true, texto: "Sobra · sumar" },
                    { valor: false, texto: "Falta · restar" },
                  ].map((opcion) => (
                    <button
                      key={opcion.texto}
                      type="button"
                      role="radio"
                      aria-checked={sumar === opcion.valor}
                      onClick={() => setSumar(opcion.valor)}
                      className={`presionable h-11 rounded-[var(--radius-control)] text-sm font-semibold ring-1 transition-colors ring-inset ${sumar === opcion.valor ? "bg-hoja-100 text-hoja-900 ring-2 ring-hoja-700" : "ring-chocolate-200"}`}
                    >
                      {opcion.texto}
                    </button>
                  ))}
                </div>
              )}

              <Contador etiqueta="Cantidad" valor={cantidad} alCambiar={setCantidad} />

              {pideVencimiento && (
                <div className="flex flex-col gap-2">
                  <Campo
                    etiqueta="Vence el"
                    type="date"
                    min={fechaLima(0)}
                    value={vencimiento}
                    onChange={(e) => setVencimiento(e.target.value)}
                  />
                  <div className="grid grid-cols-4 gap-1.5">
                    {ATAJOS_VENCIMIENTO.map((atajo) => (
                      <button
                        key={atajo.dias}
                        type="button"
                        onClick={() => setVencimiento(fechaLima(atajo.dias))}
                        className={`presionable h-9 rounded-full text-[13px] font-semibold ring-1 transition-colors ring-inset ${vencimiento === fechaLima(atajo.dias) ? "bg-cereza-50 text-cereza-700 ring-cereza-200" : "text-chocolate-700 ring-chocolate-200"}`}
                      >
                        {atajo.texto}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Campo
                  etiqueta={pideMotivo ? "Motivo" : "Nota (opcional)"}
                  placeholder={pideMotivo ? "¿Por qué se registra?" : "Ej. Producción del día"}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                />
                <div className="flex flex-wrap gap-1.5">
                  {config.motivos.map((sugerido) => (
                    <button
                      key={sugerido}
                      type="button"
                      onClick={() => setMotivo(sugerido)}
                      className={`presionable rounded-full px-3 py-1.5 text-[13px] font-medium ring-1 transition-colors ring-inset ${motivo === sugerido ? "bg-hoja-100 text-hoja-900 ring-2 ring-hoja-700" : "text-chocolate-700 ring-chocolate-200"}`}
                    >
                      {sugerido}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </Panel>

      <Escaner abierto={escaneando} alCerrar={() => setEscaneando(false)} alLeer={porCodigo} />
    </>
  );
}
