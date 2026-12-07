"use client";

import { Check, Copy, ExternalLink, ImagePlus, LoaderCircle, QrCode, Sparkles, Store } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Interruptor } from "@/shared/ui/Campos";
import { Encabezado, EstadoVacio, Esqueleto, Pestanas, Seccion } from "@/shared/ui/Elementos";
import {
  type ConfigTienda,
  type DatosTienda,
  SITIO_POR_DEFECTO,
  tiendaApi,
  urlImagenAdmin,
  urlTienda,
} from "./api";
import { comprimirImagen } from "./comprimirImagen";
import { MesasQr } from "./MesasQr";
import { PersonalizarSitio } from "./PersonalizarSitio";
import { ESTILOS, estiloTienda } from "./publico/comunes";
import { useModuloTienda } from "./useModuloTienda";

type Vista = "tienda" | "mesas";

/** Colores sugeridos para la marca; también se puede elegir cualquiera. */
const COLORES = ["#1b4636", "#7f3614", "#9b2c4a", "#5b3a8c", "#1f4f7a", "#2b2b2b", "#b45309"];

/** Tienda virtual del negocio (glase.app/<enlace>/) y las mesas con su QR. */
export function PantallaMiTienda() {
  const habilitada = useModuloTienda();
  const [vista, setVista] = useState<Vista>("tienda");
  const [config, setConfig] = useState<ConfigTienda | null>(null);

  useEffect(() => {
    if (habilitada) void tiendaApi.obtener().then(setConfig);
  }, [habilitada]);

  const publicada = config?.publicada && config.actualizadaEn;

  return (
    <>
      <Encabezado
        titulo="Mi tienda"
        subtitulo="Tu carta pública con fotos y precios, y los pedidos que llegan desde la mesa."
        acciones={
          publicada ? (
            <a
              href={urlTienda(config.slug)}
              target="_blank"
              rel="noreferrer"
              className="presionable inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] bg-superficie px-4 text-[15px] font-semibold ring-1 ring-chocolate-200 ring-inset hover:bg-harina"
            >
              <ExternalLink className="size-[18px]" />
              Ver mi tienda
            </a>
          ) : undefined
        }
      />

      {habilitada === false ? (
        <Seccion>
          <EstadoVacio
            icono={<Store />}
            titulo="Tu plan no incluye la tienda virtual"
            texto="Con este módulo tus clientes ven tu carta en línea y piden desde la mesa escaneando un QR. Pídelo a Glasé para activarlo."
          />
        </Seccion>
      ) : !config ? (
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <Esqueleto className="h-[520px] rounded-[var(--radius-panel)]" />
          <Esqueleto className="hidden h-[420px] rounded-[var(--radius-panel)] xl:block" />
        </div>
      ) : (
        <>
          <Pestanas
            id="mi-tienda"
            valor={vista}
            alCambiar={setVista}
            opciones={[
              { valor: "tienda", texto: "Tienda" },
              { valor: "mesas", texto: "Mesas y QR" },
            ]}
          />
          <div className="mt-6">
            {vista === "tienda" ? (
              <ConfiguracionTienda config={config} alGuardar={setConfig} />
            ) : (
              <MesasQr negocio={config.nombre} />
            )}
          </div>
        </>
      )}
    </>
  );
}

// ─────────────────────────── Configuración ───────────────────────────

const aDatos = (c: ConfigTienda): DatosTienda => ({
  slug: c.slug,
  descripcion: c.descripcion,
  colorMarca: c.colorMarca,
  whatsapp: c.whatsapp,
  direccion: c.direccion,
  horario: c.horario,
  instagram: c.instagram,
  publicada: c.publicada,
  sitio: c.sitio ?? SITIO_POR_DEFECTO,
});

function ConfiguracionTienda({
  config,
  alGuardar,
}: {
  config: ConfigTienda;
  alGuardar: (config: ConfigTienda) => void;
}) {
  const avisar = useAvisos();
  const [datos, setDatos] = useState<DatosTienda>(() => aDatos(config));
  const [guardando, setGuardando] = useState(false);
  const [errorEnlace, setErrorEnlace] = useState<string>();
  const [copiado, setCopiado] = useState(false);

  const cambiar = <K extends keyof DatosTienda>(campo: K, valor: DatosTienda[K]) =>
    setDatos((actual) => ({ ...actual, [campo]: valor }));

  const sinGuardar = JSON.stringify(datos) !== JSON.stringify(aDatos(config)) || !config.actualizadaEn;
  const enlace = urlTienda(datos.slug || "tu-pasteleria");

  async function guardar() {
    setGuardando(true);
    setErrorEnlace(undefined);
    try {
      const guardada = await tiendaApi.guardar(datos);
      alGuardar(guardada);
      setDatos(aDatos(guardada));
      avisar(guardada.publicada ? "Tienda guardada y publicada" : "Tienda guardada");
    } catch (err) {
      const mensaje = err instanceof ErrorApi ? err.message : "No se pudo guardar la tienda.";
      if (err instanceof ErrorApi && ["ENLACE_EN_USO", "ENLACE_INVALIDO"].includes(err.codigo ?? ""))
        setErrorEnlace(mensaje);
      avisar(mensaje, "error");
    } finally {
      setGuardando(false);
    }
  }

  async function copiar() {
    await navigator.clipboard.writeText(enlace).catch(() => undefined);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1600);
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col gap-5">
        <Seccion
          titulo="Enlace de tu tienda"
          descripcion="Así te encuentran tus clientes. Usa minúsculas y guiones."
        >
          <Campo
            etiqueta="Enlace"
            value={datos.slug}
            onChange={(e) => cambiar("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            maxLength={40}
            error={errorEnlace}
            ayuda={enlace}
            accesorio={
              <button
                type="button"
                onClick={copiar}
                aria-label="Copiar enlace"
                className="presionable grid size-9 place-items-center rounded-[10px] text-chocolate-600 hover:bg-chocolate-100"
              >
                {copiado ? <Check className="size-4 text-pistacho-700" /> : <Copy className="size-4" />}
              </button>
            }
          />
          <div className="mt-3 rounded-2xl px-4 ring-1 ring-chocolate-100 ring-inset">
            <Interruptor
              etiqueta="Tienda publicada"
              detalle={
                datos.publicada
                  ? "Cualquiera con el enlace o el QR ve tu carta"
                  : "Nadie la ve todavía: termina de configurarla con calma"
              }
              activo={datos.publicada}
              alCambiar={(valor) => cambiar("publicada", valor)}
            />
          </div>
        </Seccion>

        <Seccion
          titulo="Imágenes"
          descripcion="Se reducen solas antes de subir, para que la carta cargue rápido."
        >
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <SubirImagen
              imagen="logo"
              etiqueta="Logo"
              detalle="Cuadrado"
              tiene={config.tieneLogo}
              version={config.actualizadaEn}
              alSubir={alGuardar}
            />
            <SubirImagen
              imagen="portada"
              etiqueta="Portada"
              detalle="Horizontal, de tu local o tus productos"
              tiene={config.tienePortada}
              version={config.actualizadaEn}
              alSubir={alGuardar}
            />
          </div>
        </Seccion>

        <Seccion titulo="Presentación">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="descripcion-tienda" className="text-sm font-semibold text-chocolate-800">
                Descripción
              </label>
              <textarea
                id="descripcion-tienda"
                rows={3}
                maxLength={300}
                placeholder="Ej. Tortas, postres y bocaditos hechos cada mañana en Huamanga."
                value={datos.descripcion ?? ""}
                onChange={(e) => cambiar("descripcion", e.target.value)}
                className="w-full resize-none rounded-[var(--radius-control)] bg-superficie px-3.5 py-3 text-chocolate-900 ring-1 ring-chocolate-200 ring-inset transition-shadow duration-150 focus:ring-2 focus:ring-cereza-500 focus:outline-none"
              />
              <p className="text-right text-[13px] text-chocolate-500 tabular-nums">
                {(datos.descripcion ?? "").length}/300
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-chocolate-800">Color de tu marca</span>
              <div className="flex flex-wrap items-center gap-2">
                {COLORES.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Color ${color}`}
                    aria-pressed={datos.colorMarca === color}
                    onClick={() => cambiar("colorMarca", color)}
                    style={{ background: color }}
                    className={`presionable grid size-9 place-items-center rounded-full ring-offset-2 transition-shadow ${datos.colorMarca === color ? "ring-2 ring-chocolate-900" : ""}`}
                  >
                    {datos.colorMarca === color && <Check className="size-4 text-white" />}
                  </button>
                ))}
                <label className="presionable relative grid size-9 cursor-pointer place-items-center rounded-full bg-[conic-gradient(#e11d48,#f59e0b,#16a34a,#0ea5e9,#7c3aed,#e11d48)]">
                  <span className="sr-only">Otro color</span>
                  <input
                    type="color"
                    value={datos.colorMarca}
                    onChange={(e) => cambiar("colorMarca", e.target.value)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
              </div>
            </div>
          </div>
        </Seccion>

        <PersonalizarSitio
          sitio={datos.sitio}
          color={datos.colorMarca}
          nombre={config.nombre}
          alCambiar={(sitio) => cambiar("sitio", sitio)}
        />

        <Seccion titulo="Contacto y horario" descripcion="Todo es opcional: solo se muestra lo que llenes.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo
              etiqueta="WhatsApp"
              inputMode="tel"
              placeholder="Ej. 51 966 123 456"
              value={datos.whatsapp ?? ""}
              onChange={(e) => cambiar("whatsapp", e.target.value)}
            />
            <Campo
              etiqueta="Instagram"
              prefijo="@"
              placeholder="tupasteleria"
              value={datos.instagram ?? ""}
              onChange={(e) => cambiar("instagram", e.target.value.replace(/^@/, ""))}
            />
            <Campo
              etiqueta="Dirección"
              placeholder="Ej. Jr. 28 de Julio 145, Huamanga"
              value={datos.direccion ?? ""}
              onChange={(e) => cambiar("direccion", e.target.value)}
            />
            <Campo
              etiqueta="Horario"
              placeholder="Ej. Lun a sáb · 8:00 a. m. – 9:00 p. m."
              value={datos.horario ?? ""}
              onChange={(e) => cambiar("horario", e.target.value)}
            />
          </div>
        </Seccion>

        <div className="sticky bottom-24 z-10 flex items-center gap-3 rounded-[var(--radius-panel)] bg-superficie/95 p-3 shadow-[var(--shadow-panel)] ring-1 ring-chocolate-100 backdrop-blur lg:bottom-4">
          <p className="flex-1 pl-2 text-sm text-chocolate-500">
            {sinGuardar ? "Tienes cambios sin guardar" : "Todo guardado"}
          </p>
          <Boton onClick={guardar} cargando={guardando} disabled={!sinGuardar || datos.slug.length < 3}>
            Guardar
          </Boton>
        </div>
      </div>

      <VistaPrevia config={config} datos={datos} />
    </div>
  );
}

// ─────────────────────────── Imágenes ───────────────────────────

function SubirImagen({
  imagen,
  etiqueta,
  detalle,
  tiene,
  version,
  alSubir,
}: {
  imagen: "logo" | "portada";
  etiqueta: string;
  detalle: string;
  tiene: boolean;
  version: string | null;
  alSubir: (config: ConfigTienda) => void;
}) {
  const avisar = useAvisos();
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);

  async function elegir(archivo: File | undefined) {
    if (!archivo) return;
    setSubiendo(true);
    try {
      const reducida = await comprimirImagen(archivo, imagen === "logo" ? 512 : 1600);
      if (reducida.size > 5 * 1024 * 1024) throw new Error("La imagen debe pesar como máximo 5 MB.");
      alSubir(await tiendaApi.subirImagen(imagen, reducida));
      avisar(`${etiqueta} actualizado`);
    } catch (err) {
      avisar(err instanceof Error ? err.message : "No se pudo subir la imagen.", "error");
    } finally {
      setSubiendo(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  return (
    <button
      type="button"
      onClick={() => entrada.current?.click()}
      disabled={subiendo}
      className={`group relative flex flex-col overflow-hidden rounded-2xl text-left ring-1 ring-chocolate-200 ring-inset transition-shadow hover:ring-chocolate-400 ${imagen === "logo" ? "aspect-square" : "aspect-[16/7] sm:aspect-auto"}`}
    >
      {tiene ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={urlImagenAdmin(imagen, version)}
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,var(--color-harina-200),var(--color-harina))]" />
      )}
      <span
        className={`relative mt-auto flex items-center gap-2 p-3 ${tiene ? "bg-gradient-to-t from-black/60 to-transparent text-white" : "text-chocolate-700"}`}
      >
        {subiendo ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
        <span className="min-w-0">
          <span className="block text-sm font-semibold">
            {tiene ? `Cambiar ${etiqueta.toLowerCase()}` : etiqueta}
          </span>
          <span className={`block truncate text-xs ${tiene ? "text-white/80" : "text-chocolate-500"}`}>
            {detalle}
          </span>
        </span>
      </span>
      <input
        ref={entrada}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => elegir(e.target.files?.[0])}
      />
    </button>
  );
}

// ─────────────────────────── Vista previa ───────────────────────────

/** Así se verá la cabecera de la tienda en el celular del cliente. */
function VistaPrevia({ config, datos }: { config: ConfigTienda; datos: DatosTienda }) {
  const estilo = estiloTienda(datos.colorMarca, datos.sitio.estilo) as CSSProperties;
  const titular = datos.sitio.titular || config.nombre;

  return (
    <aside className="xl:sticky xl:top-6" style={estilo}>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-chocolate-500 uppercase">
        <Sparkles className="size-3.5" />
        Vista previa
      </p>
      <div className="tienda mx-auto w-full max-w-[340px] overflow-hidden rounded-[32px] shadow-[0_30px_60px_-30px_rgb(60_30_20/0.45)] ring-8 ring-chocolate-900">
        <div className="relative h-32 bg-[var(--marca-media)]">
          {config.tienePortada && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={urlImagenAdmin("portada", config.actualizadaEn)}
              alt=""
              className="absolute inset-0 size-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[var(--fondo)]" />
        </div>
        <div className="relative -mt-10 px-4 pb-5">
          <div className="grid size-16 place-items-center overflow-hidden rounded-2xl bg-white shadow-md">
            {config.tieneLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={urlImagenAdmin("logo", config.actualizadaEn)}
                alt=""
                className="size-full object-cover"
              />
            ) : (
              <span className="tienda-titulo text-2xl text-[var(--marca)]">{config.nombre.charAt(0)}</span>
            )}
          </div>
          <p className="mt-3 text-[11px] text-[var(--suave)]">{config.nombre}</p>
          <h3 className="tienda-titulo text-[22px] leading-tight">{titular}</h3>
          {datos.descripcion && (
            <p className="mt-1 line-clamp-3 text-[13px] text-[var(--suave)]">{datos.descripcion}</p>
          )}
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-sm">
            <span className="boton-marca grid size-8 place-items-center rounded-xl">
              <QrCode className="size-4" />
            </span>
            <span className="text-xs">
              <span className="block font-semibold">Mesa 1</span>
              <span className="text-[var(--suave)]">Elige y envía tu pedido</span>
            </span>
          </div>
          <div className="mt-3 flex gap-1.5">
            <span className="boton-marca rounded-full px-3 py-1 text-xs font-semibold">
              Todo
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold ring-1 ring-chocolate-100">
              Tortas
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold ring-1 ring-chocolate-100">
              Postres
            </span>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-chocolate-500">
        Estilo {ESTILOS[datos.sitio.estilo].nombre.toLowerCase()} · {datos.publicada ? "Publicada" : "Sin publicar"} ·{" "}
        {urlTienda(datos.slug || "tu-pasteleria").replace(/^https?:\/\//, "")}
      </p>
    </aside>
  );
}
