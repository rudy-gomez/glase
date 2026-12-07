"use client";

import { Check, Star } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Campo, Interruptor } from "@/shared/ui/Campos";
import { Seccion } from "@/shared/ui/Elementos";
import { formatoSoles } from "@/shared/formato";
import { catalogoApi, type Producto, urlFoto } from "../catalogo/api";
import type { EstiloSitio, SeccionSitio, SitioTienda } from "./api";
import { ESTILOS } from "./publico/comunes";

const MAX_DESTACADOS = 8;

const SECCIONES: { clave: SeccionSitio; etiqueta: string; detalle: string }[] = [
  { clave: "favoritos", etiqueta: "Nuestros favoritos", detalle: "Tus productos destacados, con foto grande" },
  { clave: "carta", etiqueta: "La carta", detalle: "Todos tus productos por categoría, con precios" },
  { clave: "ver3d", etiqueta: "Productos en 3D", detalle: "Solo aparece si algún producto tiene modelo 3D" },
  { clave: "comoPedir", etiqueta: "Cómo pedir desde la mesa", detalle: "Explica el QR en tres pasos" },
  { clave: "visitanos", etiqueta: "Visítanos", detalle: "Dirección, horario, Instagram y WhatsApp" },
];

/**
 * Lo que hace única a cada tienda: su estilo, la frase de la portada, el
 * producto estrella, sus favoritos y qué secciones muestra.
 */
export function PersonalizarSitio({
  sitio,
  color,
  nombre,
  alCambiar,
}: {
  sitio: SitioTienda;
  color: string;
  nombre: string;
  alCambiar: (sitio: SitioTienda) => void;
}) {
  const [productos, setProductos] = useState<Producto[] | null>(null);

  useEffect(() => {
    catalogoApi
      .productos({ activo: true, orden: "precio", direccion: "desc", porPagina: 100 })
      .then((pagina) => setProductos(pagina.datos))
      .catch(() => setProductos([]));
  }, []);

  const cambiar = <K extends keyof SitioTienda>(campo: K, valor: SitioTienda[K]) =>
    alCambiar({ ...sitio, [campo]: valor });

  const conFoto = (productos ?? []).filter((p) => p.tieneFoto);

  function alternarDestacado(id: string) {
    const ya = sitio.destacados.includes(id);
    if (!ya && sitio.destacados.length >= MAX_DESTACADOS) return;
    cambiar("destacados", ya ? sitio.destacados.filter((d) => d !== id) : [...sitio.destacados, id]);
  }

  return (
    <Seccion
      titulo="Tu sitio"
      descripcion="Dale a tu tienda su propia cara: así no se parece a ninguna otra."
    >
      <div className="flex flex-col gap-7">
        {/* Estilo */}
        <div>
          <p className="text-sm font-semibold text-chocolate-800">Estilo</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Estilo del sitio">
            {(Object.keys(ESTILOS) as EstiloSitio[]).map((clave) => {
              const e = ESTILOS[clave];
              const activo = sitio.estilo === clave;
              return (
                <button
                  key={clave}
                  type="button"
                  role="radio"
                  aria-checked={activo}
                  onClick={() => cambiar("estilo", clave)}
                  className={`presionable relative overflow-hidden rounded-2xl text-left ring-1 ring-inset transition-shadow ${activo ? "ring-2 ring-cereza-500" : "ring-chocolate-200 hover:ring-chocolate-400"}`}
                >
                  <span
                    className="block h-[92px] px-4 pt-3"
                    style={{ background: e.fondo, color: e.tinta }}
                  >
                    <span
                      className="block text-[28px] leading-none"
                      style={{ fontFamily: e.titulo, fontWeight: e.peso, letterSpacing: e.tracking }}
                    >
                      Aa
                    </span>
                    <span className="mt-2.5 flex items-center gap-1.5">
                      <span
                        className="h-5 w-14 shadow-sm"
                        style={{ background: color, borderRadius: e.radios[2] }}
                      />
                      <span className="h-5 w-9 bg-white shadow-sm" style={{ borderRadius: e.radios[2] }} />
                    </span>
                  </span>
                  <span className="block px-4 py-3">
                    <span className="block text-[15px] font-semibold text-chocolate-900">{e.nombre}</span>
                    <span className="mt-0.5 block text-[12.5px] leading-snug text-chocolate-500">
                      {e.descripcion}
                    </span>
                  </span>
                  {activo && (
                    <motion.span
                      layoutId="estilo-elegido"
                      className="absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full bg-cereza-600 text-white"
                    >
                      <Check className="size-3.5" />
                    </motion.span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <Campo
          etiqueta="Frase de la portada"
          placeholder={nombre}
          maxLength={80}
          value={sitio.titular ?? ""}
          onChange={(e) => cambiar("titular", e.target.value || null)}
          ayuda="La frase grande que se ve primero. Si la dejas vacía, se muestra el nombre del negocio."
        />

        {/* Producto estrella */}
        <div>
          <p className="text-sm font-semibold text-chocolate-800">Producto estrella</p>
          <p className="text-[13px] text-chocolate-500">
            Va en el centro de la portada, sobre su base de torta. Si no eliges, se usa el de mayor precio con foto.
          </p>
          <ListaProductos
            productos={conFoto}
            cargando={productos === null}
            elegido={(p) => sitio.estrellaId === p.id}
            marca={(p) => (sitio.estrellaId === p.id ? <Star className="size-3.5 fill-current" /> : null)}
            alElegir={(p) => cambiar("estrellaId", sitio.estrellaId === p.id ? null : p.id)}
          />
        </div>

        {/* Favoritos */}
        <div>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-semibold text-chocolate-800">Nuestros favoritos</p>
            <span className="text-[13px] text-chocolate-500 tabular-nums">
              {sitio.destacados.length}/{MAX_DESTACADOS}
            </span>
          </div>
          <p className="text-[13px] text-chocolate-500">
            Elige en orden: el primero sale más grande. Sin elegir, se muestran los de mayor precio con foto.
          </p>
          <ListaProductos
            productos={conFoto}
            cargando={productos === null}
            elegido={(p) => sitio.destacados.includes(p.id)}
            marca={(p) => {
              const i = sitio.destacados.indexOf(p.id);
              return i >= 0 ? <span className="text-[11px] font-bold tabular-nums">{i + 1}</span> : null;
            }}
            alElegir={(p) => alternarDestacado(p.id)}
          />
        </div>

        {/* Secciones */}
        <div>
          <p className="text-sm font-semibold text-chocolate-800">Secciones</p>
          <div className="mt-2 divide-y divide-chocolate-100 rounded-2xl px-4 ring-1 ring-chocolate-100 ring-inset">
            {SECCIONES.map((s) => (
              <Interruptor
                key={s.clave}
                etiqueta={s.etiqueta}
                detalle={s.detalle}
                activo={sitio.secciones[s.clave]}
                alCambiar={(valor) => cambiar("secciones", { ...sitio.secciones, [s.clave]: valor })}
              />
            ))}
          </div>
        </div>
      </div>
    </Seccion>
  );
}

function ListaProductos({
  productos,
  cargando,
  elegido,
  marca,
  alElegir,
}: {
  productos: Producto[];
  cargando: boolean;
  elegido: (p: Producto) => boolean;
  marca: (p: Producto) => React.ReactNode;
  alElegir: (p: Producto) => void;
}) {
  if (cargando) return <div className="esqueleto mt-3 h-[124px] rounded-2xl" />;
  if (productos.length === 0)
    return (
      <p className="mt-3 rounded-2xl bg-harina px-4 py-3 text-[13px] text-chocolate-600">
        Sube fotos a tus productos en Catálogo para elegirlos aquí.
      </p>
    );
  return (
    <ul className="sin-barra -mx-1 mt-3 flex gap-2.5 overflow-x-auto px-1 pt-1 pb-2">
      {productos.map((p) => {
        const activo = elegido(p);
        return (
          <li key={p.id} className="w-[104px] shrink-0">
            <button
              type="button"
              aria-pressed={activo}
              onClick={() => alElegir(p)}
              className="presionable block w-full text-left"
            >
              <span
                className={`relative isolate block aspect-square overflow-hidden rounded-2xl ring-inset transition-shadow ${activo ? "ring-[3px] ring-cereza-500" : "ring-1 ring-chocolate-200"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urlFoto(p.id)} alt="" loading="lazy" className="absolute inset-0 -z-10 size-full object-cover" />
                {activo && (
                  <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-cereza-600 text-white shadow">
                    {marca(p)}
                  </span>
                )}
              </span>
              <span className="mt-1.5 block truncate text-[12.5px] font-semibold text-chocolate-800">{p.nombre}</span>
              <span className="block text-[12px] text-chocolate-500 tabular-nums">{formatoSoles(p.precio)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
