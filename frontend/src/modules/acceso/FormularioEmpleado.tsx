"use client";

import { Check, KeyRound, ShieldCheck, Store } from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Interruptor } from "@/shared/ui/Campos";
import { Avatar } from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { accesoApi, type Empleado, type Permiso, PERMISOS, type SucursalResumen } from "./api";
import { PastillaRol, VISUAL_PERMISO } from "./permisosVisual";

interface PropsFormulario {
  abierto: boolean;
  alCerrar: () => void;
  empleado: Empleado | null;
  alGuardar: (credencial?: { email: string; clave: string }) => void;
}

/** RF03 · Alta y edición de personal: sucursales donde trabaja y qué puede hacer. */
export function FormularioEmpleado({ abierto, alCerrar, empleado, alGuardar }: PropsFormulario) {
  const { usuario } = useSesion();
  const avisar = useAvisos();
  const sucursales = usuario?.sucursales ?? [];

  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [sucursalIds, setSucursalIds] = useState<string[]>([]);
  const [permisos, setPermisos] = useState<Permiso[]>([]);
  const [activo, setActivo] = useState(true);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setNombre(empleado?.nombre ?? "");
    setEmail(empleado?.email ?? "");
    setSucursalIds(empleado?.sucursales.map((s) => s.id) ?? (sucursales[0] ? [sucursales[0].id] : []));
    // Una persona nueva empieza con lo básico: ver el inventario.
    setPermisos(empleado?.permisos ?? ["inventario.consultar"]);
    setActivo(empleado?.activo ?? true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto, empleado]);

  const esAdmin = empleado?.rol === "ADMIN";
  const alternar = <T,>(lista: T[], valor: T) =>
    lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];

  async function guardar() {
    setGuardando(true);
    try {
      if (empleado) {
        await accesoApi.editarEmpleado(
          empleado.id,
          esAdmin ? { nombre, activo } : { nombre, permisos, sucursalIds, activo },
        );
        avisar("Cambios guardados");
        alGuardar();
      } else {
        const { empleado: nuevo, credencialTemporal } = await accesoApi.registrarEmpleado({
          nombre,
          email,
          sucursalIds,
          permisos,
        });
        avisar(`${nuevo.nombre} ya es parte del equipo`);
        alGuardar({ email: nuevo.email, clave: credencialTemporal });
      }
      alCerrar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo guardar.", "error");
    } finally {
      setGuardando(false);
    }
  }

  async function restablecer() {
    if (!empleado) return;
    try {
      const { credencialTemporal } = await accesoApi.restablecerAcceso(empleado.id);
      alGuardar({ email: empleado.email, clave: credencialTemporal });
      alCerrar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo restablecer.", "error");
    }
  }

  return (
    <Panel
      abierto={abierto}
      alCerrar={alCerrar}
      ancho="lg"
      titulo={empleado ? empleado.nombre : "Nueva persona en el equipo"}
      subtitulo={empleado ? empleado.email : "Recibirá una credencial temporal para su primer ingreso."}
      pie={
        <>
          <Boton variante="secundario" onClick={alCerrar} className="flex-1">
            Cancelar
          </Boton>
          <Boton
            onClick={guardar}
            cargando={guardando}
            disabled={
              !nombre.trim() || (!empleado && !email.trim()) || (!esAdmin && sucursalIds.length === 0)
            }
            className="flex-[2]"
          >
            {empleado ? "Guardar cambios" : "Agregar al equipo"}
          </Boton>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        {empleado ? (
          /* Ficha: quién es, su rol y dónde trabaja */
          <section className="rounded-3xl bg-gradient-to-br from-harina to-cereza-50 p-5 ring-1 ring-chocolate-100">
            <div className="flex items-center gap-4">
              <Avatar nombre={empleado.nombre} tamano="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-xl font-semibold tracking-[-0.02em]">{empleado.nombre}</p>
                <p className="truncate text-sm text-chocolate-500">{empleado.email}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <PastillaRol rol={empleado.rol} />
                  {!empleado.activo && (
                    <span className="rounded-full bg-chocolate-100 px-2.5 py-1 text-xs font-semibold text-chocolate-600">
                      Inactivo
                    </span>
                  )}
                </div>
              </div>
            </div>
            {!esAdmin && (
              <div className="mt-5">
                <h3 className="mb-2 flex items-center gap-1.5 font-sans text-xs font-semibold tracking-wide text-chocolate-500 uppercase">
                  <Store className="size-3.5" /> Sucursales asignadas
                </h3>
                <ChipsSucursales
                  sucursales={sucursales}
                  elegidas={sucursalIds}
                  alAlternar={(id) => setSucursalIds(alternar(sucursalIds, id))}
                />
              </div>
            )}
          </section>
        ) : null}

        <div className="flex flex-col gap-4">
          <Campo
            etiqueta="Nombre completo"
            placeholder="Ej. Carla Ríos"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
          />
          {!empleado && (
            <Campo
              etiqueta="Correo"
              type="email"
              inputMode="email"
              placeholder="carla@tunegocio.pe"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </div>

        {!empleado && (
          <section>
            <h3 className="font-sans text-sm font-semibold text-chocolate-800">Sucursales donde trabaja</h3>
            <p className="mb-3 text-[13px] text-chocolate-500">Solo verá y operará en estas.</p>
            <ChipsSucursales
              sucursales={sucursales}
              elegidas={sucursalIds}
              alAlternar={(id) => setSucursalIds(alternar(sucursalIds, id))}
            />
          </section>
        )}

        {esAdmin ? (
          <p className="flex items-center gap-3 rounded-2xl bg-arandano-100 p-4 text-sm font-medium text-arandano-600">
            <ShieldCheck className="size-5 shrink-0" />
            Es administrador: tiene todos los permisos en todas las sucursales.
          </p>
        ) : (
          <section>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h3 className="font-sans text-sm font-semibold text-chocolate-800">Permisos y accesos</h3>
                <p className="text-[13px] text-chocolate-500">
                  <span className="cifra font-semibold text-chocolate-700">{permisos.length}</span> de{" "}
                  {PERMISOS.length} activos
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPermisos(permisos.length === PERMISOS.length ? [] : PERMISOS.map((p) => p.clave))
                }
                className="h-8 rounded-lg px-2.5 text-[13px] font-semibold text-hoja-800 hover:bg-hoja-100"
              >
                {permisos.length === PERMISOS.length ? "Quitar todos" : "Marcar todos"}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PERMISOS.map((permiso) => {
                const activo = permisos.includes(permiso.clave);
                const visual = VISUAL_PERMISO[permiso.clave];
                return (
                  <button
                    key={permiso.clave}
                    type="button"
                    role="switch"
                    aria-checked={activo}
                    onClick={() => setPermisos(alternar(permisos, permiso.clave))}
                    className={`presionable flex items-start gap-3 rounded-2xl p-3.5 text-left ring-1 transition-colors ring-inset ${
                      activo ? "bg-hoja-100/60 ring-hoja-800/30" : "bg-superficie ring-chocolate-200 hover:bg-harina"
                    }`}
                  >
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-xl transition-opacity [&>svg]:size-[18px] ${visual.tono} ${activo ? "" : "opacity-55"}`}
                    >
                      {visual.icono}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-chocolate-900">{permiso.titulo}</span>
                      <span className="block text-xs leading-snug text-chocolate-500">{permiso.detalle}</span>
                    </span>
                    <span
                      aria-hidden
                      className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ${activo ? "bg-hoja-800" : "bg-chocolate-200"}`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform ${activo ? "translate-x-4" : ""}`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {empleado && empleado.id !== usuario?.id && (
          <section className="flex flex-col gap-3">
            <h3 className="font-sans text-sm font-semibold text-chocolate-800">Acceso</h3>
            <div className="rounded-2xl px-4 ring-1 ring-chocolate-100 ring-inset">
              <Interruptor
                etiqueta="Acceso activo"
                detalle="Si lo desactivas, se cierran sus sesiones"
                activo={activo}
                alCambiar={setActivo}
              />
            </div>
            <Boton variante="secundario" icono={<KeyRound className="size-[18px]" />} onClick={restablecer}>
              Restablecer acceso
            </Boton>
          </section>
        )}
      </div>
    </Panel>
  );
}

function ChipsSucursales({
  sucursales,
  elegidas,
  alAlternar,
}: {
  sucursales: SucursalResumen[];
  elegidas: string[];
  alAlternar: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {sucursales.map((sucursal) => {
        const elegida = elegidas.includes(sucursal.id);
        return (
          <button
            key={sucursal.id}
            type="button"
            aria-pressed={elegida}
            onClick={() => alAlternar(sucursal.id)}
            className={`presionable flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 transition-colors ring-inset ${
              elegida ? "bg-hoja-800 text-crema ring-hoja-800" : "bg-superficie ring-chocolate-200 hover:bg-harina"
            }`}
          >
            {elegida ? <Check className="size-4" /> : <Store className="size-4 text-chocolate-400" />}
            {sucursal.nombre}
          </button>
        );
      })}
    </div>
  );
}
