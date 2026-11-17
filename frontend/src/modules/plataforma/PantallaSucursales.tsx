"use client";

import { MapPin, Plus, Store, Warehouse } from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { BotonFlotante } from "@/shared/layout/BotonFlotante";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Interruptor } from "@/shared/ui/Campos";
import { Encabezado, Esqueleto, Insignia, Seccion } from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { plataformaApi, type Sucursal } from "./api";

type Formulario = { tipo: "sucursal"; sucursal: Sucursal | null } | { tipo: "almacen" };

/** RF02 · Locales de atención y lugares de producción o almacenamiento del negocio. */
export function PantallaSucursales() {
  const { recargar, ubicacion, elegirUbicacion } = useSesion();
  const avisar = useAvisos();
  const [version, setVersion] = useState(0);
  const [formulario, setFormulario] = useState<Formulario | null>(null);

  const sucursales = useConsulta(() => plataformaApi.sucursales(), [version]);
  const ubicaciones = useConsulta(() => plataformaApi.ubicaciones(), [version]);
  const almacenes = (ubicaciones.datos?.datos ?? []).filter((u) => u.tipo === "ALMACEN");

  const alGuardar = async (mensaje: string) => {
    avisar(mensaje);
    setVersion((v) => v + 1);
    // El selector de "trabajando en" también debe enterarse.
    await recargar();
  };

  return (
    <>
      <Encabezado
        titulo="Sucursales"
        subtitulo="Cada sucursal tiene su propio inventario. Los almacenes abastecen a todas."
        acciones={
          <>
            <Boton
              variante="secundario"
              icono={<Warehouse className="size-[18px]" />}
              onClick={() => setFormulario({ tipo: "almacen" })}
            >
              Nuevo almacén
            </Boton>
            <Boton
              icono={<Plus className="size-[18px]" />}
              onClick={() => setFormulario({ tipo: "sucursal", sucursal: null })}
            >
              Nueva sucursal
            </Boton>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {!sucursales.datos
          ? [0, 1].map((i) => <Esqueleto key={i} className="h-40 rounded-[var(--radius-panel)]" />)
          : sucursales.datos.datos.map((sucursal) => {
              const actual = ubicacion?.id === sucursal.ubicacionId;
              return (
                <article
                  key={sucursal.id}
                  className={`flex flex-col rounded-[var(--radius-panel)] bg-superficie p-5 shadow-[var(--shadow-panel)] ring-1 ring-inset ${actual ? "ring-cereza-200" : "ring-chocolate-100"} ${sucursal.activa ? "" : "opacity-60"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-11 place-items-center rounded-xl bg-chocolate-900 text-crema">
                      <Store className="size-5" />
                    </span>
                    {sucursal.activa ? (
                      <Insignia tono="exito" punto>
                        Abierta
                      </Insignia>
                    ) : (
                      <Insignia>Inactiva</Insignia>
                    )}
                  </div>
                  <h2 className="mt-4 text-xl font-semibold">{sucursal.nombre}</h2>
                  <p className="mt-1 flex items-start gap-1.5 text-sm text-chocolate-500">
                    <MapPin className="mt-0.5 size-4 shrink-0" />
                    {sucursal.direccion ?? "Sin dirección registrada"}
                  </p>
                  <div className="mt-5 flex gap-2 border-t border-chocolate-100 pt-4">
                    <Boton
                      variante="secundario"
                      tamano="sm"
                      onClick={() => setFormulario({ tipo: "sucursal", sucursal })}
                    >
                      Editar
                    </Boton>
                    {sucursal.activa && !actual && (
                      <Boton
                        variante="fantasma"
                        tamano="sm"
                        onClick={() => elegirUbicacion(sucursal.ubicacionId)}
                      >
                        Trabajar aquí
                      </Boton>
                    )}
                    {actual && (
                      <span className="ml-auto self-center text-xs font-semibold text-cereza-700">
                        Trabajando aquí
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
      </div>

      <Seccion
        titulo="Almacenes y talleres"
        descripcion="Donde produces o guardas antes de enviar a tus locales."
        className="mt-6"
      >
        {almacenes.length ? (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {almacenes.map((almacen) => (
              <li
                key={almacen.id}
                className="flex items-center gap-3 rounded-2xl p-3 ring-1 ring-chocolate-100 ring-inset"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-caramelo-100 text-caramelo-700">
                  <Warehouse className="size-5" />
                </span>
                <span className="font-medium">{almacen.nombre}</span>
              </li>
            ))}
          </ul>
        ) : (
          <button
            type="button"
            onClick={() => setFormulario({ tipo: "almacen" })}
            className="w-full rounded-2xl border-2 border-dashed border-chocolate-200 p-5 text-sm font-medium text-chocolate-500 hover:bg-harina"
          >
            Agrega tu taller de producción o almacén central
          </button>
        )}
      </Seccion>

      <BotonFlotante
        icono={<Plus className="size-5" />}
        texto="Sucursal"
        alPulsar={() => setFormulario({ tipo: "sucursal", sucursal: null })}
      />

      <FormularioSucursal
        formulario={formulario}
        alCerrar={() => setFormulario(null)}
        alGuardar={alGuardar}
        alFallar={(err) => avisar(err instanceof ErrorApi ? err.message : "No se pudo guardar.", "error")}
      />
    </>
  );
}

interface PropsFormulario {
  formulario: Formulario | null;
  alCerrar: () => void;
  alGuardar: (mensaje: string) => Promise<void>;
  alFallar: (error: unknown) => void;
}

function FormularioSucursal({ formulario, alCerrar, alGuardar, alFallar }: PropsFormulario) {
  const sucursal = formulario?.tipo === "sucursal" ? formulario.sucursal : null;
  const [nombre, setNombre] = useState("");
  const [direccion, setDireccion] = useState("");
  const [activa, setActiva] = useState(true);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    setNombre(sucursal?.nombre ?? "");
    setDireccion(sucursal?.direccion ?? "");
    setActiva(sucursal?.activa ?? true);
  }, [formulario, sucursal]);

  const esAlmacen = formulario?.tipo === "almacen";

  async function guardar() {
    setGuardando(true);
    try {
      if (esAlmacen) {
        await plataformaApi.registrarAlmacen(nombre);
        await alGuardar("Almacén registrado");
      } else if (sucursal) {
        await plataformaApi.editarSucursal(sucursal.id, {
          nombre,
          direccion: direccion || undefined,
          activa,
        });
        await alGuardar("Sucursal actualizada");
      } else {
        await plataformaApi.registrarSucursal({ nombre, direccion: direccion || undefined });
        await alGuardar("Sucursal creada con su propio inventario");
      }
      alCerrar();
    } catch (err) {
      alFallar(err);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Panel
      abierto={formulario !== null}
      alCerrar={alCerrar}
      titulo={esAlmacen ? "Nuevo almacén o taller" : sucursal ? "Editar sucursal" : "Nueva sucursal"}
      subtitulo={esAlmacen ? "Donde produces o guardas antes de enviar a tus locales." : undefined}
      pie={
        <Boton tamano="lg" ancho onClick={guardar} cargando={guardando} disabled={nombre.trim().length < 2}>
          Guardar
        </Boton>
      }
    >
      <div className="flex flex-col gap-4">
        <Campo
          etiqueta="Nombre"
          placeholder={esAlmacen ? "Ej. Taller central" : "Ej. Sucursal Centro"}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
        {!esAlmacen && (
          <Campo
            etiqueta="Dirección"
            placeholder="Ej. Jr. 28 de Julio 145"
            value={direccion}
            onChange={(e) => setDireccion(e.target.value)}
          />
        )}
        {sucursal && (
          <div className="rounded-2xl px-4 ring-1 ring-chocolate-100 ring-inset">
            <Interruptor
              etiqueta="Sucursal activa"
              detalle="Si la desactivas, conserva su historial"
              activo={activa}
              alCambiar={setActiva}
            />
          </div>
        )}
      </div>
    </Panel>
  );
}
