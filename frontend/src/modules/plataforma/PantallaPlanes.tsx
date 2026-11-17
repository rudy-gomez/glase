"use client";

import { Layers, Plus, Store, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { BotonFlotante } from "@/shared/layout/BotonFlotante";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Contador, Interruptor } from "@/shared/ui/Campos";
import { Encabezado, Esqueleto, EstadoVacio, Insignia, Seccion } from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { type Plan, plataformaApi } from "./api";

/** Planes del servicio: precio mensual y límites de sucursales y usuarios. */
export function PantallaPlanes() {
  const [version, setVersion] = useState(0);
  const [editando, setEditando] = useState<Plan | null | undefined>(undefined);
  const planes = useConsulta(() => plataformaApi.planes(), [version]);

  return (
    <>
      <Encabezado
        titulo="Planes"
        subtitulo="El plan fija el precio mensual y cuántas sucursales y usuarios puede tener un negocio."
        acciones={
          <Boton icono={<Plus className="size-[18px]" />} onClick={() => setEditando(null)}>
            Nuevo plan
          </Boton>
        }
      />

      {!planes.datos ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} className="h-56 rounded-[var(--radius-panel)]" />
          ))}
        </div>
      ) : planes.datos.datos.length === 0 ? (
        <Seccion>
          <EstadoVacio
            icono={<Layers />}
            titulo="Aún no hay planes"
            texto="Crea al menos un plan para registrar negocios."
            accion={<Boton onClick={() => setEditando(null)}>Crear plan</Boton>}
          />
        </Seccion>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {planes.datos.datos.map((plan, i) => {
            // El plan intermedio se destaca en chocolate: es el que más se recomienda.
            const destacado = planes.datos!.datos.length >= 3 && i === 1;
            return (
              <article
                key={plan.id}
                className={`flex flex-col rounded-[var(--radius-panel)] p-6 ring-1 ring-inset ${destacado ? "bg-chocolate-900 text-crema ring-chocolate-900" : "bg-superficie shadow-[var(--shadow-panel)] ring-chocolate-100"} ${plan.activo ? "" : "opacity-60"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-xl font-semibold">{plan.nombre}</h2>
                  {!plan.activo && <Insignia>Inactivo</Insignia>}
                </div>
                <p className={`mt-1 min-h-10 text-sm ${destacado ? "text-crema/60" : "text-chocolate-500"}`}>
                  {plan.descripcion ?? " "}
                </p>
                <p className="cifra mt-5 font-display text-[40px] leading-none font-semibold">
                  {formatoSoles(plan.precioMensual)}
                  <span
                    className={`text-base font-normal ${destacado ? "text-crema/60" : "text-chocolate-500"}`}
                  >
                    {" "}
                    /mes
                  </span>
                </p>
                <ul
                  className={`mt-6 flex flex-col gap-2.5 text-sm ${destacado ? "text-crema/85" : "text-chocolate-700"}`}
                >
                  <li className="flex items-center gap-2">
                    <Store className={`size-4 ${destacado ? "text-cereza-500" : "text-cereza-600"}`} />
                    Hasta {plan.limiteSucursales} {plan.limiteSucursales === 1 ? "sucursal" : "sucursales"}
                  </li>
                  <li className="flex items-center gap-2">
                    <UsersRound className={`size-4 ${destacado ? "text-cereza-500" : "text-cereza-600"}`} />
                    Hasta {plan.limiteUsuarios} usuarios
                  </li>
                </ul>
                <div
                  className={`mt-6 flex items-center justify-between border-t pt-4 ${destacado ? "border-white/10" : "border-chocolate-100"}`}
                >
                  <span className={`text-sm ${destacado ? "text-crema/60" : "text-chocolate-500"}`}>
                    {plan.negocios} {plan.negocios === 1 ? "negocio" : "negocios"}
                  </span>
                  <Boton
                    variante={destacado ? "secundario" : "fantasma"}
                    tamano="sm"
                    onClick={() => setEditando(plan)}
                  >
                    Editar
                  </Boton>
                </div>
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
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (plan === undefined) return;
    setNombre(plan?.nombre ?? "");
    setDescripcion(plan?.descripcion ?? "");
    setPrecio(plan ? String(plan.precioMensual) : "");
    setSucursales(plan?.limiteSucursales ?? 1);
    setUsuarios(plan?.limiteUsuarios ?? 5);
    setActivo(plan?.activo ?? true);
  }, [plan]);

  async function guardar() {
    const datos = {
      nombre,
      descripcion: descripcion || null,
      precioMensual: Number(precio.replace(",", ".")),
      limiteSucursales: sucursales,
      limiteUsuarios: usuarios,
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
        <div className="rounded-2xl px-4 ring-1 ring-chocolate-100 ring-inset">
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
