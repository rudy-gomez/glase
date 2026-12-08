"use client";

import { PackageOpen, SearchX } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { catalogoApi } from "@/modules/catalogo/api";
import { Escaner } from "@/modules/catalogo/Escaner";
import { FotoProducto } from "@/modules/catalogo/FotoProducto";
import { formatoFecha, unidadCorta } from "@/shared/formato";
import { useConsulta, useDiferido } from "@/shared/hooks/useConsulta";
import { useAccionRapida } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Buscador } from "@/shared/ui/Buscador";
import { SelectorCompacto } from "@/shared/ui/Campos";
import {
  ColumnaOrdenable,
  type Direccion,
  EstadoVacio,
  Filtros,
  ListaEsqueleto,
  Paginacion,
  Seccion,
  tabla,
} from "@/shared/ui/Elementos";
import {
  type EstadoExistencia,
  type Existencia,
  inventarioApi,
  type OrdenExistencias,
  type Resumen,
} from "./api";
import { DetalleExistencia } from "./DetalleExistencia";
import { InsigniaExistencia } from "./Estados";

const POR_PAGINA = 15;
type FiltroEstado = "" | EstadoExistencia;

/** RF05 · Qué hay en la ubicación, con su estado y su próximo vencimiento. */
export function VistaExistencias({ resumen }: { resumen?: Resumen }) {
  const parametros = useSearchParams();
  const { ubicacion } = useSesion();
  const accion = useAccionRapida();
  const avisar = useAvisos();

  const estadoInicial = parametros.get("estado") as FiltroEstado | null;
  const [estado, setEstado] = useState<FiltroEstado>(estadoInicial ?? "");
  // Las tarjetas del encabezado cambian el filtro a través de la dirección.
  useEffect(() => {
    setEstado(estadoInicial ?? "");
    setPagina(1);
  }, [estadoInicial]);
  const [buscar, setBuscar] = useState("");
  const [orden, setOrden] = useState<OrdenExistencias>("nombre");
  const [direccion, setDireccion] = useState<Direccion>("asc");
  const [pagina, setPagina] = useState(1);
  const [detalle, setDetalle] = useState<Existencia | null>(null);
  const [escaneando, setEscaneando] = useState(false);

  const texto = useDiferido(buscar);
  const existencias = useConsulta(
    ubicacion
      ? () =>
          inventarioApi.existencias({
            ubicacionId: ubicacion.id,
            buscar: texto,
            estado: estado || undefined,
            orden,
            direccion,
            pagina,
            porPagina: POR_PAGINA,
          })
      : null,
    [ubicacion?.id, texto, estado, orden, direccion, pagina, accion?.version],
  );

  function ordenarPor(columna: OrdenExistencias) {
    if (orden === columna) setDireccion(direccion === "asc" ? "desc" : "asc");
    else {
      setOrden(columna);
      setDireccion("asc");
    }
    setPagina(1);
  }

  async function porCodigo(codigo: string) {
    setEscaneando(false);
    try {
      const producto = await catalogoApi.porCodigo(codigo, ubicacion?.id);
      setEstado("");
      setBuscar(producto.nombre);
    } catch {
      avisar("Ningún producto tiene ese código.", "error");
    }
  }

  const lista = existencias.datos;
  const sinStock = resumen ? resumen.productos - resumen.normales - resumen.bajoMinimo : undefined;

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <Buscador
          valor={buscar}
          alCambiar={(valor) => {
            setBuscar(valor);
            setPagina(1);
          }}
          etiqueta="Buscar producto"
          placeholder="Buscar producto o código"
          alEscanear={() => setEscaneando(true)}
          alIngresarCodigo={porCodigo}
        />
        <div className="flex items-center gap-2">
          <Filtros
            id="estado-existencias"
            etiqueta="Estado"
            valor={estado}
            alCambiar={(valor) => {
              setEstado(valor);
              setPagina(1);
            }}
            opciones={[
              { valor: "", texto: "Todos", cuenta: resumen?.productos },
              { valor: "NORMAL", texto: "Normal", cuenta: resumen?.normales },
              { valor: "BAJO_MINIMO", texto: "Bajo mínimo", cuenta: resumen?.bajoMinimo, tono: "aviso" },
              { valor: "AGOTADO", texto: "Sin stock", cuenta: sinStock, tono: "alerta" },
            ]}
          />
        </div>
        <SelectorCompacto
          etiqueta="Ordenar por"
          className="lg:hidden"
          value={`${orden}:${direccion}`}
          onChange={(e) => {
            const [o, d] = e.target.value.split(":") as [OrdenExistencias, Direccion];
            setOrden(o);
            setDireccion(d);
            setPagina(1);
          }}
          opciones={[
            { valor: "nombre:asc", texto: "Ordenar: nombre (A–Z)" },
            { valor: "disponible:asc", texto: "Ordenar: menos disponible" },
            { valor: "disponible:desc", texto: "Ordenar: más disponible" },
            { valor: "vencimiento:asc", texto: "Ordenar: vence antes" },
          ]}
        />
      </div>

      <Seccion sinRelleno>
        {!lista && existencias.cargando ? (
          <ListaEsqueleto filas={6} />
        ) : !lista || lista.datos.length === 0 ? (
          buscar ? (
            <EstadoVacio
              icono={<SearchX />}
              titulo="Sin resultados"
              texto={`Ningún producto coincide con «${buscar}».`}
            />
          ) : (
            <EstadoVacio
              icono={<PackageOpen />}
              titulo="Nada en esta lista"
              texto="Ningún producto está en este estado ahora mismo."
            />
          )
        ) : (
          <>
            {/* Celular: lista con la cifra disponible a la derecha */}
            <ul className="divide-y divide-chocolate-100 lg:hidden">
              {lista.datos.map((fila) => (
                <li key={fila.producto.id}>
                  <button
                    type="button"
                    onClick={() => setDetalle(fila)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-harina"
                  >
                    <FotoProducto
                      productoId={fila.producto.id}
                      tieneFoto={fila.producto.tieneFoto}
                      categoria={fila.producto.categoria}
                      className="size-12"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{fila.producto.nombre}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <InsigniaExistencia estado={fila.estado} />
                        {fila.vencido > 0 && (
                          <span className="text-xs font-semibold text-cereza-700">
                            {fila.vencido} vencido
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="cifra font-display text-2xl leading-none font-semibold">
                        {fila.disponible}
                      </p>
                      <p className="mt-1 text-xs text-chocolate-500">{unidadCorta(fila.producto.unidad)}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            {/* Escritorio: tabla numerada, ordenable, con encabezado fijo */}
            <div className={`hidden lg:block ${tabla.contenedor}`}>
              <table className={tabla.tabla}>
                <thead className={tabla.encabezado}>
                  <tr>
                    <th scope="col" className="w-10">
                      #
                    </th>
                    <ColumnaOrdenable
                      texto="Producto"
                      activa={orden === "nombre"}
                      direccion={direccion}
                      alOrdenar={() => ordenarPor("nombre")}
                    />
                    <th scope="col">Estado</th>
                    <ColumnaOrdenable
                      texto="Próximo vencimiento"
                      activa={orden === "vencimiento"}
                      direccion={direccion}
                      alOrdenar={() => ordenarPor("vencimiento")}
                    />
                    <th scope="col" className="text-right">
                      Vencido
                    </th>
                    <th scope="col" className="text-right">
                      Mínimo
                    </th>
                    <ColumnaOrdenable
                      texto="Disponible"
                      alinear="derecha"
                      activa={orden === "disponible"}
                      direccion={direccion}
                      alOrdenar={() => ordenarPor("disponible")}
                    />
                  </tr>
                </thead>
                <tbody>
                  {lista.datos.map((fila, i) => (
                    <tr key={fila.producto.id} onClick={() => setDetalle(fila)} className={tabla.fila}>
                      <td className={tabla.numero}>{(lista.pagina - 1) * lista.porPagina + i + 1}</td>
                      <td>
                        <div className="flex items-center gap-3">
                          <FotoProducto
                            productoId={fila.producto.id}
                            tieneFoto={fila.producto.tieneFoto}
                            categoria={fila.producto.categoria}
                            className="size-10"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{fila.producto.nombre}</p>
                            <p className="text-sm text-chocolate-500">{fila.producto.categoria}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <InsigniaExistencia estado={fila.estado} />
                      </td>
                      <td className="text-chocolate-700">
                        {fila.proximoVencimiento ? formatoFecha(fila.proximoVencimiento) : "—"}
                      </td>
                      <td
                        className={`cifra text-right ${fila.vencido > 0 ? "font-semibold text-cereza-700" : "text-chocolate-400"}`}
                      >
                        {fila.vencido}
                      </td>
                      <td className="cifra text-right text-chocolate-600">{fila.stockMinimo}</td>
                      <td className="text-right">
                        <span className="cifra font-display text-xl font-semibold">{fila.disponible}</span>
                        <span className="ml-1 text-xs text-chocolate-500">
                          {unidadCorta(fila.producto.unidad)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Paginacion {...lista} nombre="productos" alCambiar={setPagina} />
          </>
        )}
      </Seccion>

      <DetalleExistencia existencia={detalle} alCerrar={() => setDetalle(null)} />
      <Escaner abierto={escaneando} alCerrar={() => setEscaneando(false)} alLeer={porCodigo} />
    </>
  );
}
