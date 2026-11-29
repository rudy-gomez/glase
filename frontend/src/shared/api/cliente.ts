/**
 * Cliente HTTP de la API. Envía la cookie de sesión y convierte los errores
 * del formato { error: { codigo, mensaje } } en ErrorApi.
 */

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
    mensaje: string,
    readonly detalles: { campo: string; mensaje: string }[] = [],
  ) {
    super(mensaje);
    this.name = "ErrorApi";
  }
}

/**
 * - En producción vale "/": la API se sirve en el mismo sitio que la interfaz (proxy de nginx).
 * - Sin variable, usa el mismo equipo en el puerto 4000 (sirve en el celular por la red local).
 */
function urlBase(): string {
  const configurada = process.env.NEXT_PUBLIC_API_URL;
  if (configurada) return configurada.replace(/\/$/, "");

  if (typeof window === "undefined") return "http://localhost:4000";
  return `${window.location.protocol}//${window.location.hostname}:4000`;
}

export const urlApi = (ruta: string) => `${urlBase()}/api/v1${ruta}`;

type Consulta = Record<string, string | number | boolean | undefined | null>;

/** Arma "?a=1&b=2" omitiendo los valores vacíos. */
export function conConsulta(ruta: string, consulta: Consulta = {}): string {
  const parametros = new URLSearchParams();

  for (const [clave, valor] of Object.entries(consulta)) {
    if (valor !== undefined && valor !== null && valor !== "") {
      parametros.set(clave, String(valor));
    }
  }

  const texto = parametros.toString();
  return texto ? `${ruta}?${texto}` : ruta;
}

// Si la sesión vence en cualquier pantalla, el proveedor de sesión lo escucha y redirige.
const oyentesSesion = new Set<() => void>();
export const alPerderSesion = (oyente: () => void) => {
  oyentesSesion.add(oyente);
  return () => {
    oyentesSesion.delete(oyente);
  };
};

async function solicitar<T>(
  metodo: string,
  ruta: string,
  cuerpo?: unknown,
  cabeceras: Record<string, string> = {},
): Promise<T> {
  const esFormulario = cuerpo instanceof FormData;

  let respuesta: Response;
  try {
    respuesta = await fetch(urlApi(ruta), {
      method: metodo,
      credentials: "include",
      headers: cuerpo !== undefined && !esFormulario ? { "Content-Type": "application/json", ...cabeceras } : cabeceras,
      body: cuerpo === undefined ? undefined : esFormulario ? cuerpo : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi(0, "SIN_CONEXION", "No hay conexión con el servidor. Revisa tu internet.");
  }

  if (respuesta.status === 204) return undefined as T;

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    const error = datos?.error ?? {};

    if (respuesta.status === 401 && ruta !== "/auth/login") {
      oyentesSesion.forEach((oyente) => oyente());
    }

    throw new ErrorApi(
      respuesta.status,
      error.codigo ?? "ERROR",
      error.mensaje ?? "Ocurrió un error. Intenta nuevamente.",
      error.detalles,
    );
  }

  return datos as T;
}

export const api = {
  get: <T>(ruta: string, consulta?: Consulta) => solicitar<T>("GET", conConsulta(ruta, consulta)),
  post: <T>(ruta: string, cuerpo?: unknown, cabeceras?: Record<string, string>) =>
    solicitar<T>("POST", ruta, cuerpo ?? {}, cabeceras),
  patch: <T>(ruta: string, cuerpo: unknown) => solicitar<T>("PATCH", ruta, cuerpo),
  put: <T>(ruta: string, cuerpo: unknown) => solicitar<T>("PUT", ruta, cuerpo),
  delete: <T>(ruta: string) => solicitar<T>("DELETE", ruta),
};

export interface Pagina<T> {
  datos: T[];
  pagina: number;
  porPagina: number;
  total: number;
  totalPaginas: number;
}

export interface Lista<T> {
  datos: T[];
}
