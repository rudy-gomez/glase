"use client";

import {
  Building2,
  Check,
  Layers,
  Pencil,
  Plus,
  QrCode,
  Sparkles,
  Store,
  UsersRound,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { BotonFlotante } from "@/shared/layout/BotonFlotante";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Contador, Interruptor } from "@/shared/ui/Campos";
import { CabeceraModulo, claseBotonBanda, TarjetaCifra } from "@/shared/ui/CabeceraModulo";
import { Esqueleto, EstadoVacio, Insignia, Seccion } from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { type Plan, plataformaApi } from "./api";

/** Planes del servicio: precio mensual y límites de sucursales y usuarios. */
export function PantallaPlanes() {
  const [version, setVersion] = useState(0);
  const [editando, setEditando] = useState<Plan | null | undefined>(undefined);
  const planes = useConsulta(() => plataformaApi.planes(), [version]);

  const lista = planes.datos?.datos ?? [];
  const masElegido = lista.reduce<Plan | null>((a, b) => (b.negocios > (a?.negocios ?? 0) ? b : a), null);
  const recurrente = lista.reduce((suma, p) => suma + p.negocios * p.precioMensual, 0);
  const COLORES = [
    { tile: "bg-pistacho-100 text-pistacho-700", acento: "text-pistacho-700", barra: "bg-pistacho-500" },
    { tile: "bg-cereza-100 text-cereza-700", acento: "text-cereza-700", barra: "bg-cereza-500" },
    { tile: "bg-arandano-100 text-arandano-600", acento: "text-arandano-600", barra: "bg-arandano-600" },
    { tile: "bg-caramelo-100 text-caramelo-700", acento: "text-caramelo-700", barra: "bg-caramelo-500" },
  ];

  return (
    <>
      <CabeceraModulo
        icono={<Layers />}
        titulo="Planes"
        subtitulo="El plan fija el precio mensual y cuántas sucursales y usuarios puede tener un negocio."
        acciones={
          <button type="button" onClick={() => setEditando(null)} className={claseBotonBanda}>
            <Plus className="size-5" /> Nuevo plan
          </button>
        }
      >
        {planes.datos && lista.length > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 max-sm:[&>:last-child:nth-child(odd)]:col-span-2">
            <TarjetaCifra
              icono={<Layers />}
              tono="bg-arandano-100 text-arandano-600"
              titulo="Planes activos"
              valor={lista.filter((p) => p.activo).length}
              detalle={`de ${lista.length} creados`}
            />
            <TarjetaCifra
              icono={<Building2 />}
              tono="bg-pistacho-100 text-pistacho-700"
              titulo="Negocios con plan"
              valor={lista.reduce((s, p) => s + p.negocios, 0)}
              detalle={masElegido ? `El más elegido: ${masElegido.nombre}` : undefined}
            />
            <TarjetaCifra
              icono={<Wallet />}
              tono="bg-caramelo-100 text-caramelo-700"
              titulo="Valor mensual de los planes"
              valor={formatoSoles(recurrente)}
              detalle="precio × negocios en cada plan"
            />
          </div>
        )}
      </CabeceraModulo>

      {!planes.datos ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} className="h-72 rounded-[var(--radius-panel)]" />
          ))}
        </div>
      ) : lista.length === 0 ? (
        <Seccion>
          <EstadoVacio
            icono={<Layers />}
            titulo="Aún no hay planes"
            texto="Crea al menos un plan para registrar negocios."
            accion={<Boton onClick={() => setEditando(null)}>Crear plan</Boton>}
          />
        </Seccion>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {lista.map((plan, i) => {
            const color = COLORES[i % COLORES.length]!;
            const destacado = masElegido?.id === plan.id && plan.negocios > 0;
            const totalNegocios = lista.reduce((s, p) => s + p.negocios, 0);
            return (
              <article
                key={plan.id}
                className={`relative flex flex-col overflow-hidden rounded-[28px] bg-superficie p-6 shadow-[0_20px_40px_-32px_rgb(60_30_10/0.6)] ring-1 ring-inset ${
                  destacado ? "ring-2 ring-cereza-500/70" : "ring-chocolate-100"
                } ${plan.activo ? "" : "opacity-60"}`}
              >
                {destacado && (
                  <span className="absolute top-5 right-5 inline-flex items-center gap-1 rounded-full bg-cereza-500 px-2.5 py-1 text-[11px] font-semibold text-white">
                    <Sparkles className="size-3" /> Más elegido
                  </span>
                )}
                <span className={`grid size-12 place-items-center rounded-2xl ${color.tile}`}>
                  <Layers className="size-6" />
                </span>
                <div className="mt-4 flex items-center gap-2">
                  <h2 className="font-display text-2xl font-semibold">{plan.nombre}</h2>
                  {!plan.activo && <Insignia>Inactivo</Insignia>}
                </div>
                <p className="mt-1 min-h-10 text-sm text-chocolate-500">{plan.descripcion ?? " "}</p>

                <p className="cifra mt-4 font-display text-[38px] leading-none font-semibold whitespace-nowrap">
                  {formatoSoles(plan.precioMensual)}
                  <span className="font-sans text-base font-normal text-chocolate-500"> /mes</span>
                </p>

                <ul className="mt-6 flex flex-col gap-3 text-sm text-chocolate-700">
                  <li className="flex items-center gap-2.5">
                    <span className={`grid size-6 place-items-center rounded-full ${color.tile}`}>
                      <Check className="size-3.5" />
                    </span>
                    Hasta <strong className="cifra">{plan.limiteSucursales}</strong>{" "}
                    {plan.limiteSucursales === 1 ? "sucursal" : "sucursales"}
                    <Store className="ml-auto size-4 text-chocolate-300" />
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className={`grid size-6 place-items-center rounded-full ${color.tile}`}>
                      <Check className="size-3.5" />
                    </span>
                    Hasta <strong className="cifra">{plan.limiteUsuarios}</strong> usuarios
                    <UsersRound className="ml-auto size-4 text-chocolate-300" />
                  </li>
                  {plan.incluyeTienda && (
                    <li className="flex items-center gap-2.5">
                      <span className={`grid size-6 place-items-center rounded-full ${color.tile}`}>
                        <Check className="size-3.5" />
                      </span>
                      Tienda virtual y pedidos en mesa
                      <QrCode className="ml-auto size-4 text-chocolate-300" />
                    </li>
                  )}
                </ul>

                <div className="mt-6 rounded-2xl bg-harina p-3.5">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-chocolate-600">
                      <strong className="cifra text-chocolate-900">{plan.negocios}</strong>{" "}
                      {plan.negocios === 1 ? "negocio" : "negocios"}
                    </span>
                    <span className={`cifra text-xs font-semibold ${color.acento}`}>
                      {formatoSoles(plan.negocios * plan.precioMensual)}/mes
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-chocolate-100">
                    <div
                      className={`h-full rounded-full ${color.barra}`}
                      style={{ width: `${totalNegocios ? (plan.negocios / totalNegocios) * 100 : 0}%` }}
                    />
                  </div>
                </div>

                <Boton
                  variante={destacado ? "principal" : "secundario"}
                  ancho
                  className="mt-5"
                  icono={<Pencil className="size-4" />}
                  onClick={() => setEditando(plan)}
                >
                  Editar plan
                </Boton>
              </article>
            );
          })}
        </div>
      )}

      <BotonFlotante icono={<Plus className="size-5" />} texto="Plan" alPulsar={() => setEditando(null)} />

      <FormularioPlan
        plan={editando}
        alCerrar={() => setEditando(undefined)}
        alGuardar={() => setVersion((v) => v + 1)}
      />
    </>
  );
}

function FormularioPlan({
  plan,
  alCerrar,
  alGuardar,
}: {
  /** undefined: cerrado · null: plan nuevo. */
  plan: Plan | null | undefined;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const avisar = useAvisos();
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [precio, setPrecio] = useState("");
  const [sucursales, setSucursales] = useState(1);
  const [usuarios, setUsuarios] = useState(5);
  const [activo, setActivo] = useState(true);
  const [incluyeTienda, setIncluyeTienda] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (plan === undefined) return;
    setNombre(plan?.nombre ?? "");
    setDescripcion(plan?.descripcion ?? "");
    setPrecio(plan ? String(plan.precioMensual) : "");
    setSucursales(plan?.limiteSucursales ?? 1);
    setUsuarios(plan?.limiteUsuarios ?? 5);
    setActivo(plan?.activo ?? true);
    setIncluyeTienda(plan?.incluyeTienda ?? false);
  }, [plan]);

  async function guardar() {
    const datos = {
      nombre,
      descripcion: descripcion || null,
      precioMensual: Number(precio.replace(",", ".")),
      limiteSucursales: sucursales,
      limiteUsuarios: usuarios,
      incluyeTienda,
      activo,
    };

    setGuardando(true);
    try {
      if (plan) await plataformaApi.editarPlan(plan.id, datos);
      else await plataformaApi.crearPlan(datos);
      avisar(plan ? "Plan actualizado" : "Plan creado");
      alGuardar();
      alCerrar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo guardar el plan.", "error");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Panel
      abierto={plan !== undefined}
      alCerrar={alCerrar}
      titulo={plan ? `Editar ${plan.nombre}` : "Nuevo plan"}
      subtitulo={
        plan && plan.negocios > 0
          ? "Los negocios que ya lo tienen conservan sus límites hasta que cambien de plan."
          : undefined
      }
      pie={
        <Boton tamano="lg" ancho onClick={guardar} cargando={guardando} disabled={!nombre.trim() || !precio}>
          Guardar plan
        </Boton>
      }
    >
      <div className="flex flex-col gap-4">
        <Campo
          etiqueta="Nombre"
          placeholder="Ej. Crece"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
        <Campo
          etiqueta="Descripción"
          placeholder="Ej. Hasta tres locales y un taller"
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
        />
        <Campo
          etiqueta="Precio mensual"
          prefijo="S/"
          inputMode="decimal"
          value={precio}
          onChange={(e) => setPrecio(e.target.value.replace(/[^\d.,]/g, ""))}
        />
        <div className="grid grid-cols-2 gap-3">
          <Contador
            etiqueta="Sucursales"
            valor={sucursales}
            alCambiar={(v) => setSucursales(Math.min(50, Math.max(1, v || 1)))}
          />
          <Contador
            etiqueta="Usuarios"
            valor={usuarios}
            alCambiar={(v) => setUsuarios(Math.min(500, Math.max(1, v || 1)))}
          />
        </div>
        <div className="divide-y divide-chocolate-100 rounded-2xl px-4 ring-1 ring-chocolate-100 ring-inset">
          <Interruptor
            etiqueta="Incluye tienda virtual"
            detalle="Carta pública, QR en las mesas y pedidos que llegan a caja"
            activo={incluyeTienda}
            alCambiar={setIncluyeTienda}
          />
          <Interruptor
            etiqueta="Disponible para nuevos negocios"
            detalle="Un plan inactivo no se ofrece al registrar negocios"
            activo={activo}
            alCambiar={setActivo}
          />
        </div>
      </div>
    </Panel>
  );
}
