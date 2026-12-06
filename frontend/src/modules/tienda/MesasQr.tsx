"use client";

import { Plus, Printer, QrCode, RefreshCw } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { plataformaApi } from "@/modules/plataforma/api";
import { ErrorApi } from "@/shared/api/cliente";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { SelectorCompacto } from "@/shared/ui/Campos";
import { EstadoVacio, Esqueleto, Insignia, Seccion } from "@/shared/ui/Elementos";
import { type Mesa, tiendaApi, urlQrMesa } from "./api";
import { CodigoQr, svgQr } from "./CodigoQr";

/**
 * Cada mesa tiene un QR fijo. Al escanearlo, el cliente recibe 15 minutos para
 * pedir; quien abre la carta desde el historial o un enlace solo puede mirar.
 */
export function MesasQr({ negocio }: { negocio: string }) {
  const avisar = useAvisos();
  const { ubicacion } = useSesion();
  const sucursales = useConsulta(() => plataformaApi.sucursales(), []);
  const activas = (sucursales.datos?.datos ?? []).filter((s) => s.activa);
  const [sucursalId, setSucursalId] = useState<string>("");

  // Empieza en la sucursal donde se está trabajando.
  useEffect(() => {
    if (sucursalId || !activas.length) return;
    setSucursalId((activas.find((s) => s.ubicacionId === ubicacion?.id) ?? activas[0]!).id);
  }, [activas, sucursalId, ubicacion?.id]);

  const mesas = useConsulta(sucursalId ? () => tiendaApi.mesas(sucursalId) : null, [sucursalId]);
  const lista = mesas.datos?.datos ?? [];
  const sucursal = activas.find((s) => s.id === sucursalId);

  const [nombre, setNombre] = useState("");
  const [creando, setCreando] = useState(false);

  // Sugiere el siguiente número: "Mesa 5" si ya hay cuatro.
  useEffect(() => setNombre(`Mesa ${lista.length + 1}`), [lista.length, sucursalId]);

  async function crear(e: FormEvent) {
    e.preventDefault();
    if (!sucursalId || !nombre.trim()) return;
    setCreando(true);
    try {
      await tiendaApi.crearMesa({ sucursalId, nombre: nombre.trim() });
      await mesas.recargar();
      avisar(`${nombre.trim()} lista para imprimir su QR`);
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo crear la mesa.", "error");
    } finally {
      setCreando(false);
    }
  }

  const imprimir = (cuales: Mesa[]) => imprimirQr(negocio, sucursal?.nombre ?? "", cuales);

  if (sucursales.datos && !activas.length) {
    return (
      <Seccion>
        <EstadoVacio
          icono={<QrCode />}
          titulo="Sin sucursales activas"
          texto="Las mesas pertenecen a una sucursal."
        />
      </Seccion>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        {activas.length > 1 && (
          <SelectorCompacto
            etiqueta="Sucursal"
            className="w-56"
            value={sucursalId}
            onChange={(e) => setSucursalId(e.target.value)}
            opciones={activas.map((s) => ({ valor: s.id, texto: s.nombre }))}
          />
        )}
        <form onSubmit={crear} className="flex flex-1 items-center gap-2 sm:max-w-sm">
          <input
            aria-label="Nombre de la nueva mesa"
            value={nombre}
            maxLength={30}
            onChange={(e) => setNombre(e.target.value)}
            className="h-10 min-w-0 flex-1 rounded-[10px] bg-superficie px-3 text-sm ring-1 ring-chocolate-200 ring-inset focus:ring-2 focus:ring-cereza-500 focus:outline-none"
          />
          <Boton
            type="submit"
            tamano="sm"
            icono={<Plus className="size-4" />}
            cargando={creando}
            disabled={!sucursalId}
          >
            Agregar mesa
          </Boton>
        </form>
        <Boton
          variante="secundario"
          tamano="sm"
          className="ml-auto"
          icono={<Printer className="size-4" />}
          disabled={!lista.some((m) => m.activa)}
          onClick={() => imprimir(lista.filter((m) => m.activa))}
        >
          Imprimir todos
        </Boton>
      </div>

      <p className="rounded-2xl bg-hoja-100 px-4 py-3 text-sm text-hoja-800">
        Pega el QR en cada mesa. Quien lo escanea tiene <strong>15 minutos</strong> para pedir, y solo
        mientras haya una caja abierta en {sucursal?.nombre ?? "la sucursal"}. Si una mesa no se usa,
        desactívala.
      </p>

      {!mesas.datos ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Esqueleto key={i} className="h-56 rounded-[var(--radius-panel)]" />
          ))}
        </div>
      ) : lista.length === 0 ? (
        <Seccion>
          <EstadoVacio
            icono={<QrCode />}
            titulo="Aún no hay mesas"
            texto="Agrega tus mesas y luego imprime sus códigos QR para pegarlos."
          />
        </Seccion>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {lista.map((mesa) => (
            <TarjetaMesa
              key={mesa.id}
              mesa={mesa}
              alCambiar={() => void mesas.recargar()}
              alImprimir={() => imprimir([mesa])}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function TarjetaMesa({
  mesa,
  alCambiar,
  alImprimir,
}: {
  mesa: Mesa;
  alCambiar: () => void;
  alImprimir: () => void;
}) {
  const avisar = useAvisos();
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  async function ejecutar(accion: () => Promise<unknown>, mensaje: string) {
    setOcupado(true);
    try {
      await accion();
      avisar(mensaje);
      alCambiar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo actualizar la mesa.", "error");
    } finally {
      setOcupado(false);
      setConfirmar(false);
    }
  }

  return (
    <li
      className={`flex flex-col rounded-[var(--radius-panel)] bg-superficie p-4 shadow-[var(--shadow-panel)] ring-1 ring-chocolate-100 ring-inset ${mesa.activa ? "" : "opacity-70"}`}
    >
      <div className="flex gap-4">
        <div
          className={`shrink-0 rounded-xl p-1 ring-1 ring-chocolate-100 ${mesa.activa ? "" : "grayscale"}`}
        >
          <CodigoQr texto={urlQrMesa(mesa.codigo)} className="size-24" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-lg font-semibold">{mesa.nombre}</h3>
            {mesa.activa ? (
              <Insignia tono="exito" punto>
                Activa
              </Insignia>
            ) : (
              <Insignia>Inactiva</Insignia>
            )}
          </div>
          <p className="mt-1 font-mono text-xs tracking-wider text-chocolate-500">{mesa.codigo}</p>
          <p className="mt-2 text-[13px] text-chocolate-500">
            {mesa.activa ? "Recibe pedidos al escanear" : "Muestra la carta, sin pedidos"}
          </p>
        </div>
      </div>

      {confirmar ? (
        <div className="mt-4 rounded-xl bg-caramelo-100 p-3 text-[13px] text-caramelo-700">
          El QR impreso de esta mesa dejará de funcionar. Tendrás que imprimir y pegar el nuevo.
          <div className="mt-2 flex gap-2">
            <Boton
              tamano="sm"
              variante="oscuro"
              cargando={ocupado}
              onClick={() => ejecutar(() => tiendaApi.regenerarCodigo(mesa.id), "Nuevo código generado")}
            >
              Generar nuevo
            </Boton>
            <Boton tamano="sm" variante="fantasma" onClick={() => setConfirmar(false)}>
              Cancelar
            </Boton>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-chocolate-100 pt-3">
          <Boton
            tamano="sm"
            variante="secundario"
            icono={<Printer className="size-4" />}
            disabled={!mesa.activa}
            onClick={alImprimir}
          >
            Imprimir
          </Boton>
          <Boton
            tamano="sm"
            variante="fantasma"
            disabled={ocupado}
            onClick={() =>
              ejecutar(
                () => tiendaApi.editarMesa(mesa.id, { activa: !mesa.activa }),
                mesa.activa ? `${mesa.nombre} desactivada` : `${mesa.nombre} activada`,
              )
            }
          >
            {mesa.activa ? "Desactivar" : "Activar"}
          </Boton>
          <Boton
            tamano="sm"
            variante="fantasma"
            className="ml-auto"
            icono={<RefreshCw className="size-4" />}
            onClick={() => setConfirmar(true)}
            title="Si el QR se copió o se perdió"
          >
            Nuevo código
          </Boton>
        </div>
      )}
    </li>
  );
}

// ─────────────────────────── Impresión ───────────────────────────

const escapar = (texto: string) =>
  texto.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

/** Hoja A4 con un cartel por mesa (cuatro por página), lista para recortar y pegar. */
function imprimirQr(negocio: string, sucursal: string, mesas: Mesa[]) {
  const ventana = window.open("", "_blank", "width=900,height=1000");
  if (!ventana) return;

  const carteles = mesas
    .map(
      (mesa) => `
      <article>
        <p class="negocio">${escapar(negocio)}</p>
        <div class="qr">${svgQr(urlQrMesa(mesa.codigo))}</div>
        <p class="mesa">${escapar(mesa.nombre)}</p>
        <p class="ayuda">Escanea para ver la carta y pedir desde tu mesa.<br/>Pagas en caja.</p>
        <p class="codigo">${escapar(sucursal)} · ${mesa.codigo}</p>
      </article>`,
    )
    .join("");

  ventana.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"/>
<title>QR de mesas · ${escapar(negocio)}</title>
<style>
  @page { size: A4; margin: 10mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; color: #2b1a14; }
  main { display: grid; grid-template-columns: 1fr 1fr; gap: 8mm; }
  article { break-inside: avoid; border: 1px dashed #c9bfb3; border-radius: 6mm; padding: 8mm 6mm; text-align: center; height: 132mm; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .negocio { font-family: Georgia, serif; font-size: 15pt; font-weight: 600; margin: 0 0 4mm; }
  .qr { width: 62mm; height: 62mm; }
  .qr svg { width: 100%; height: 100%; }
  .mesa { font-family: Georgia, serif; font-size: 24pt; font-weight: 700; margin: 4mm 0 1mm; }
  .ayuda { font-size: 10.5pt; color: #5c4a40; margin: 0; line-height: 1.4; }
  .codigo { font-size: 8pt; color: #9a8b80; margin: 3mm 0 0; letter-spacing: .08em; }
</style></head><body><main>${carteles}</main>
<script>window.onload = () => { window.focus(); window.print(); };</script>
</body></html>`);
  ventana.document.close();
}
