"use client";

import { CalendarRange, Hash, LineChart as IconoLinea, Receipt, Wallet } from "lucide-react";
import { useState } from "react";
import { fechaLima, formatoFecha, formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { SelectorCompacto } from "@/shared/ui/Campos";
import { CabeceraModulo, TarjetaCifra } from "@/shared/ui/CabeceraModulo";
import {
  Esqueleto,
  EstadoVacio,
  ListaEsqueleto,
  Paginacion,
  Seccion,
  tabla,
} from "@/shared/ui/Elementos";
import { IconoMetodo } from "@/shared/ui/MetodosPago";
import { plataformaApi, TEXTO_METODO } from "./api";
import { GraficoIngresos, Tarjeta } from "./PantallaPanel";

type Periodo = "mes" | "anterior" | "90" | "todo";

/** Primer y último día del mes actual o del anterior, en hora de Lima. */
function rangoMes(desplazamiento: 0 | -1) {
  const [anio, mes] = fechaLima().split("-").map(Number) as [number, number];
  const inicio = new Date(Date.UTC(anio, mes - 1 + desplazamiento, 1));
  const fin = new Date(Date.UTC(anio, mes + desplazamiento, 0));
  return { desde: inicio.toISOString().slice(0, 10), hasta: fin.toISOString().slice(0, 10) };
}

/** Historial de pagos de suscripción registrados por el superadministrador. */
export function PantallaPagos() {
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [negocioId, setNegocioId] = useState("");
  const [pagina, setPagina] = useState(1);

  const rango =
    periodo === "mes"
      ? rangoMes(0)
      : periodo === "anterior"
        ? rangoMes(-1)
        : periodo === "90"
          ? { desde: fechaLima(-89), hasta: fechaLima() }
          : {};

  const negocios = useConsulta(() => plataformaApi.negocios({ orden: "nombre" }), []);
  const pagos = useConsulta(
    () => plataformaApi.pagos({ ...rango, negocioId: negocioId || undefined, pagina, porPagina: 20 }),
    [periodo, negocioId, pagina],
  );

  const lista = pagos.datos;
  const resumen = useConsulta(() => plataformaApi.resumen(), []);
  const textoPeriodo = {
    mes: "este mes",
    anterior: "el mes anterior",
    "90": "los últimos 90 días",
    todo: "todo el historial",
  }[periodo];

  return (
    <>
      <CabeceraModulo
        icono={<Receipt />}
        titulo="Pagos"
        subtitulo="Pagos de suscripción que registraste. Glasé no cobra automáticamente: cada pago se registra al recibirlo."
      >
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 max-sm:[&>:last-child:nth-child(odd)]:col-span-2">
          <TarjetaCifra
            icono={<Wallet />}
            tono="bg-pistacho-100 text-pistacho-700"
            titulo="Total cobrado"
            valor={lista ? formatoSoles(lista.montoTotal) : "…"}
            detalle={`en ${textoPeriodo}`}
          />
          <TarjetaCifra
            icono={<Hash />}
            tono="bg-arandano-100 text-arandano-600"
            titulo="Pagos registrados"
            valor={lista ? lista.total : "…"}
            detalle={`en ${textoPeriodo}`}
          />
          <TarjetaCifra
            icono={<CalendarRange />}
            tono="bg-caramelo-100 text-caramelo-700"
            titulo="Pago promedio"
            valor={lista ? formatoSoles(lista.total ? lista.montoTotal / lista.total : 0) : "…"}
            detalle="por cada pago registrado"
          />
        </div>
      </CabeceraModulo>

      <Tarjeta
        className="mb-5"
        icono={<IconoLinea />}
        tono="bg-cereza-100 text-cereza-700"
        titulo="Ingresos por mes"
        descripcion="Todos los pagos registrados, por mes de pago."
      >
        {resumen.datos ? (
          <GraficoIngresos porMes={resumen.datos.ingresos.porMes} alto="h-52" />
        ) : (
          <Esqueleto className="h-64" />
        )}
      </Tarjeta>

      <div className="mb-4 grid gap-3 rounded-2xl bg-superficie p-3 shadow-[0_12px_30px_-24px_rgb(60_30_10/0.45)] ring-1 ring-chocolate-100 sm:grid-cols-2 lg:flex lg:items-center">
        <SelectorCompacto
          etiqueta="Periodo"
          value={periodo}
          onChange={(e) => {
            setPeriodo(e.target.value as Periodo);
            setPagina(1);
          }}
          opciones={[
            { valor: "mes", texto: "Este mes" },
            { valor: "anterior", texto: "Mes anterior" },
            { valor: "90", texto: "Últimos 90 días" },
            { valor: "todo", texto: "Todo el historial" },
          ]}
        />
        <SelectorCompacto
          etiqueta="Negocio"
          value={negocioId}
          onChange={(e) => {
            setNegocioId(e.target.value);
            setPagina(1);
          }}
          opciones={[
            { valor: "", texto: "Todos los negocios" },
            ...(negocios.datos?.datos ?? []).map((n) => ({ valor: n.id, texto: n.nombre })),
          ]}
        />
        {lista && (
          <p className="text-sm text-chocolate-500 lg:ml-auto">
            Total del filtro:{" "}
            <span className="cifra font-display text-lg font-semibold text-chocolate-900">
              {formatoSoles(lista.montoTotal)}
            </span>
          </p>
        )}
      </div>

      <Seccion sinRelleno>
        {!lista ? (
          <ListaEsqueleto />
        ) : lista.datos.length === 0 ? (
          <EstadoVacio
            icono={<Receipt />}
            titulo="Sin pagos"
            texto="No hay pagos registrados en este periodo."
          />
        ) : (
          <>
            <ul className="divide-y divide-chocolate-100 lg:hidden">
              {lista.datos.map((pago) => (
                <li key={pago.id} className="flex items-center gap-3 px-4 py-3">
                  <IconoMetodo metodo={pago.metodo} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{pago.negocio.nombre}</p>
                    <p className="text-sm text-chocolate-500">
                      {formatoFecha(pago.fechaPago)} · {TEXTO_METODO[pago.metodo]} · {pago.meses}{" "}
                      {pago.meses === 1 ? "mes" : "meses"}
                    </p>
                  </div>
                  <p className="cifra font-display text-lg font-semibold">{formatoSoles(pago.monto)}</p>
                </li>
              ))}
            </ul>

            <div className={`hidden lg:block ${tabla.contenedor}`}>
              <table className={tabla.tabla}>
                <thead className={tabla.encabezado}>
                  <tr>
                    <th scope="col" className="w-10">
                      #
                    </th>
                    <th scope="col">Fecha</th>
                    <th scope="col">Negocio</th>
                    <th scope="col">Plan</th>
                    <th scope="col">Periodo cubierto</th>
                    <th scope="col">Medio</th>
                    <th scope="col">Registró</th>
                    <th scope="col" className="text-right">
                      Monto
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lista.datos.map((pago, i) => (
                    <tr key={pago.id} className={`${tabla.fila} cursor-default`}>
                      <td className={tabla.numero}>{(lista.pagina - 1) * lista.porPagina + i + 1}</td>
                      <td className="cifra whitespace-nowrap">{formatoFecha(pago.fechaPago)}</td>
                      <td className="font-medium">{pago.negocio.nombre}</td>
                      <td className="text-chocolate-700">{pago.plan}</td>
                      <td className="cifra text-chocolate-700">
                        {formatoFecha(pago.periodoDesde)} – {formatoFecha(pago.periodoHasta)}
                        <span className="ml-1.5 text-sm text-chocolate-500">
                          ({pago.meses} {pago.meses === 1 ? "mes" : "meses"})
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <IconoMetodo metodo={pago.metodo} className="size-8" />
                          <div>
                            <p className="text-sm font-medium">{TEXTO_METODO[pago.metodo]}</p>
                            {pago.referencia && <p className="text-xs text-chocolate-500">{pago.referencia}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="text-chocolate-700">{pago.registradoPor}</td>
                      <td className="cifra text-right font-semibold text-pistacho-700">
                        +{formatoSoles(pago.monto)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacion {...lista} nombre="pagos" alCambiar={setPagina} />
          </>
        )}
      </Seccion>
    </>
  );
}
