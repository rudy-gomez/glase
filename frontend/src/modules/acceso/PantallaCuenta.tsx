"use client";

import { Check, KeyRound, LogOut, MapPin } from "lucide-react";
import { useState } from "react";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Avatar, Encabezado, Insignia, Seccion } from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { PERMISOS } from "./api";
import { FormularioPassword } from "./FormularioPassword";

const ROL_TEXTO = { SUPERADMIN: "Superadministrador", ADMIN: "Administrador", EMPLEADO: "Empleado" } as const;

/** Datos de la cuenta, permisos efectivos y seguridad. */
export function PantallaCuenta() {
  const { usuario, salir } = useSesion();
  const avisar = useAvisos();
  const [cambiando, setCambiando] = useState(false);

  if (!usuario) return null;

  const tienePermiso = (clave: string) =>
    usuario.rol === "ADMIN" || usuario.permisos.some((p) => p === clave);

  return (
    <>
      <Encabezado
        titulo="Mi cuenta"
        subtitulo="Tus datos, lo que puedes hacer y la seguridad de tu acceso."
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Seccion>
          <div className="flex items-center gap-4">
            <Avatar nombre={usuario.nombre} tamano="lg" />
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-semibold">{usuario.nombre}</p>
              <p className="truncate text-chocolate-500">{usuario.email}</p>
            </div>
          </div>
          <dl className="mt-6 grid gap-4 text-sm">
            <div>
              <dt className="text-chocolate-500">Rol</dt>
              <dd className="mt-1">
                <Insignia tono="oscuro">{ROL_TEXTO[usuario.rol]}</Insignia>
              </dd>
            </div>
            {usuario.negocio && (
              <div>
                <dt className="text-chocolate-500">Negocio</dt>
                <dd className="mt-1 font-medium">{usuario.negocio.nombre}</dd>
              </div>
            )}
            {usuario.sucursales.length > 0 && (
              <div>
                <dt className="text-chocolate-500">Sucursales</dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {usuario.sucursales.map((s) => (
                    <span key={s.id} className="inline-flex items-center gap-1 text-chocolate-800">
                      <MapPin className="size-3.5 text-cereza-600" />
                      {s.nombre}
                    </span>
                  ))}
                </dd>
              </div>
            )}
          </dl>
        </Seccion>

        <div className="flex flex-col gap-5">
          {usuario.rol !== "SUPERADMIN" && (
            <Seccion
              titulo="Lo que puedes hacer"
              descripcion={
                usuario.rol === "ADMIN"
                  ? "Como administrador tienes todos los permisos."
                  : "Tu administrador define estos permisos."
              }
            >
              <ul className="grid gap-2 sm:grid-cols-2">
                {PERMISOS.map((permiso) => {
                  const tiene = tienePermiso(permiso.clave);
                  return (
                    <li
                      key={permiso.clave}
                      className={`flex items-start gap-2.5 ${tiene ? "" : "opacity-45"}`}
                    >
                      <span
                        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${tiene ? "bg-pistacho-500 text-white" : "bg-chocolate-200"}`}
                      >
                        {tiene && <Check className="size-3" strokeWidth={3} />}
                      </span>
                      <span>
                        <span className="block text-sm font-medium">{permiso.titulo}</span>
                        <span className="block text-xs text-chocolate-500">{permiso.detalle}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Seccion>
          )}

          <Seccion
            titulo="Seguridad"
            descripcion="Al cambiar la contraseña se cierran tus sesiones en otros dispositivos."
          >
            <div className="flex flex-col gap-3 sm:flex-row">
              <Boton
                variante="secundario"
                icono={<KeyRound className="size-[18px]" />}
                onClick={() => setCambiando(true)}
              >
                Cambiar contraseña
              </Boton>
              <Boton variante="peligro" icono={<LogOut className="size-[18px]" />} onClick={salir}>
                Cerrar sesión
              </Boton>
            </div>
          </Seccion>
        </div>
      </div>

      <Panel abierto={cambiando} alCerrar={() => setCambiando(false)} titulo="Cambiar contraseña">
        <FormularioPassword
          alTerminar={() => {
            setCambiando(false);
            avisar("Contraseña actualizada");
          }}
        />
      </Panel>
    </>
  );
}
