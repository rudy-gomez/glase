/**
 * EQ-01 · Rendimiento y EQ-03 · Escalabilidad (Sprint 2).
 *
 * Usuarios virtuales que buscan productos, consultan categorías y revisan existencias,
 * como el personal en hora punta. La carga sube por etapas hasta 2 000 usuarios simultáneos.
 *
 *   k6 run -e URL=<sitio> -e EMAIL=<usuario> -e CLAVE=<contraseña> pruebas/carga/eq01-rendimiento.js
 *
 * Con K6_WEB_DASHBOARD=true y K6_WEB_DASHBOARD_EXPORT=<archivo>.html, k6 guarda un reporte HTML.
 * Solo hace lecturas: no crea ventas ni modifica datos de producción.
 */
import http from "k6/http";
import { check, sleep } from "k6";

const URL = __ENV.URL;
const ETAPAS_PRUEBA_CORTA = [{ duration: "20s", target: 5 }];
// Demostración en vivo: 50 usuarios en menos de un minuto.
const ETAPAS_DEMO = [
  { duration: "20s", target: 50 },
  { duration: "20s", target: 50 },
  { duration: "10s", target: 0 },
];
const ETAPAS_COMPLETAS = [
  { duration: "1m", target: 100 },
  { duration: "2m", target: 500 },
  { duration: "2m", target: 1000 },
  { duration: "2m", target: 2000 },
  { duration: "1m", target: 2000 },
  { duration: "1m", target: 0 },
];

export const options = {
  stages: __ENV.DEMO ? ETAPAS_DEMO : __ENV.CORTA ? ETAPAS_PRUEBA_CORTA : ETAPAS_COMPLETAS,
  // Medidas de EQ-01: p95 ≤ 2 s y menos de 1 % de errores.
  thresholds: {
    http_req_duration: ["p(95)<2000"],
    http_req_failed: ["rate<0.01"],
  },
  summaryTrendStats: ["avg", "min", "med", "p(90)", "p(95)", "p(99)", "max"],
};

/** Inicia sesión una vez y comparte la cookie con todos los usuarios virtuales. */
export function setup() {
  const respuesta = http.post(
    `${URL}/api/v1/auth/login`,
    JSON.stringify({ email: __ENV.EMAIL, password: __ENV.CLAVE }),
    { headers: { "Content-Type": "application/json", Origin: URL } },
  );
  check(respuesta, { "inicio de sesión": (r) => r.status === 200 });

  const cookie = respuesta.cookies.glase_sid[0].value;
  const sucursales = http.get(`${URL}/api/v1/sucursales`, { headers: { Cookie: `glase_sid=${cookie}` } });

  return { cookie, tiendaId: sucursales.json("datos.0.ubicacionId") };
}

const BUSQUEDAS = ["torta", "pie", "porcion", "cafe", "pan", "chocolate", ""];

export default function ({ cookie, tiendaId }) {
  const parametros = (nombre) => ({ headers: { Cookie: `glase_sid=${cookie}` }, tags: { name: nombre } });
  const azar = Math.random();

  let respuesta;
  if (azar < 0.5) {
    const texto = BUSQUEDAS[Math.floor(Math.random() * BUSQUEDAS.length)];
    respuesta = http.get(`${URL}/api/v1/productos?buscar=${texto}&porPagina=20`, parametros("buscar productos"));
  } else if (azar < 0.8) {
    respuesta = http.get(
      `${URL}/api/v1/inventario/existencias?ubicacionId=${tiendaId}&porPagina=20`,
      parametros("existencias"),
    );
  } else {
    respuesta = http.get(`${URL}/api/v1/categorias`, parametros("categorías"));
  }

  check(respuesta, { "respuesta 200": (r) => r.status === 200 });

  // Tiempo que una persona tarda entre una acción y otra.
  sleep(1 + Math.random() * 2);
}
