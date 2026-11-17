"use client";

import { Check, KeyRound } from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Interruptor } from "@/shared/ui/Campos";
import { Panel } from "@/shared/ui/Panel";
import { accesoApi, type Empleado, type Permiso, PERMISOS } from "./api";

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
      <div className="flex flex-col gap-7">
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

        {esAdmin ? (
          <p className="rounded-2xl bg-arandano-100 p-4 text-sm font-medium text-arandano-600">
            Es administrador: tiene todos los permisos en todas las sucursales.
          </p>
        ) : (
          <>
            <section>
              <h3 className="font-sans text-sm font-semibold text-chocolate-800">Sucursales donde trabaja</h3>
              <p className="mb-3 text-[13px] text-chocolate-500">Solo verá y operará en estas.</p>
              <div className="flex flex-wrap gap-2">
                {sucursales.map((sucursal) => {
                  const elegida = sucursalIds.includes(sucursal.id);
                  return (
                    <button
                      key={sucursal.id}
                      type="button"
                      aria-pressed={elegida}
                      onClick={() => setSucursalIds(alternar(sucursalIds, sucursal.id))}
                      className={`presionable flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 transition-colors ring-inset ${elegida ? "bg-chocolate-900 text-crema ring-chocolate-900" : "ring-chocolate-200 hover:bg-harina"}`}
                    >
                      {elegida && <Check className="size-4" />}
                      {sucursal.nombre}
                    </button>
                  );
                })}
              </div>
            </section>

            <section>
              <h3 className="mb-1 font-sans text-sm font-semibold text-chocolate-800">Qué puede hacer</h3>
              <div className="divide-y divide-chocolate-100 rounded-2xl px-4 ring-1 ring-chocolate-100 ring-inset">
                {PERMISOS.map((permiso) => (
                  <Interruptor
                    key={permiso.clave}
                    etiqueta={permiso.titulo}
                    detalle={permiso.detalle}
                    activo={permisos.includes(permiso.clave)}
                    alCambiar={() => setPermisos(alternar(permisos, permiso.clave))}
                  />
                ))}
              </div>
            </section>
          </>
        )}

        {empleado && empleado.id !== usuario?.id && (
          <section className="flex flex-col gap-3">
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
