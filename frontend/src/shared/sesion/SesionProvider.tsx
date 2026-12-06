"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { accesoApi, type Permiso, type UsuarioSesion } from "@/modules/acceso/api";
import { plataformaApi, type Ubicacion } from "@/modules/plataforma/api";
import { enlaceDeTienda } from "@/modules/tienda/rutas";
import { alPerderSesion } from "@/shared/api/cliente";

interface ContextoSesion {
  usuario: UsuarioSesion | null;
  cargando: boolean;
  /** Ubicaciones donde el usuario puede operar (tiendas y, para el administrador, almacenes). */
  ubicaciones: Ubicacion[];
  ubicacion: Ubicacion | null;
  elegirUbicacion: (id: string) => void;
  puede: (permiso: Permiso) => boolean;
  iniciar: (usuario: UsuarioSesion) => Promise<void>;
  salir: () => Promise<void>;
  recargar: () => Promise<void>;
}

const Contexto = createContext<ContextoSesion | null>(null);
const CLAVE_UBICACION = "glase.ubicacion";

const RUTAS_PUBLICAS = ["/ingresar/", "/privacidad/", "/terminos/"];
// Páginas legales: se pueden leer con o sin sesión.
const RUTAS_LEGALES = ["/privacidad/", "/terminos/"];

/** La tienda virtual de cada negocio (glase.app/<enlace>/) es pública y no usa la sesión. */
const esTiendaPublica = (ruta: string) => enlaceDeTienda(ruta) !== null;

function leerUbicacionGuardada(): string | null {
  try {
    return localStorage.getItem(CLAVE_UBICACION);
  } catch {
    return null;
  }
}

export function SesionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const ruta = usePathname();

  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [ubicaciones, setUbicaciones] = useState<Ubicacion[]>([]);
  const [ubicacionId, setUbicacionId] = useState<string | null>(null);

  const cargarUbicaciones = useCallback(async (actual: UsuarioSesion) => {
    if (actual.rol === "SUPERADMIN") {
      setUbicaciones([]);
      return;
    }

    const { datos } = await plataformaApi.ubicaciones();
    setUbicaciones(datos);

    const guardada = leerUbicacionGuardada();
    const valida = datos.find((u) => u.id === guardada) ?? datos.find((u) => u.tipo === "TIENDA") ?? datos[0];
    setUbicacionId(valida?.id ?? null);
  }, []);

  const iniciar = useCallback(
    async (nuevo: UsuarioSesion) => {
      setUsuario(nuevo);
      if (!nuevo.debeCambiarPassword) await cargarUbicaciones(nuevo);
    },
    [cargarUbicaciones],
  );

  const recargar = useCallback(async () => {
    if (esTiendaPublica(window.location.pathname)) {
      setCargando(false);
      return;
    }
    try {
      await iniciar(await accesoApi.yo());
    } catch {
      setUsuario(null);
    } finally {
      setCargando(false);
    }
  }, [iniciar]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  // Si la API responde 401 en cualquier pantalla, se vuelve al inicio de sesión.
  useEffect(
    () =>
      alPerderSesion(() => {
        setUsuario(null);
        const actual = window.location.pathname.replace(/\/?$/, "/");
        if (!RUTAS_LEGALES.includes(actual) && !esTiendaPublica(actual)) router.replace("/ingresar/");
      }),
    [router],
  );

  // Protege las rutas privadas y obliga a cambiar la contraseña temporal.
  useEffect(() => {
    if (cargando) return;

    if (esTiendaPublica(ruta)) return;
    const esPublica = RUTAS_PUBLICAS.includes(ruta);
    if (!usuario && !esPublica) router.replace("/ingresar/");
    else if (usuario?.debeCambiarPassword && ruta !== "/cambiar-password/" && !RUTAS_LEGALES.includes(ruta))
      router.replace("/cambiar-password/");
  }, [cargando, usuario, ruta, router]);

  const valor = useMemo<ContextoSesion>(
    () => ({
      usuario,
      cargando,
      ubicaciones,
      ubicacion: ubicaciones.find((u) => u.id === ubicacionId) ?? null,
      elegirUbicacion: (id) => {
        setUbicacionId(id);
        try {
          localStorage.setItem(CLAVE_UBICACION, id);
        } catch {
          // Sin almacenamiento local solo se pierde la preferencia.
        }
      },
      puede: (permiso) =>
        usuario?.rol === "ADMIN" || (usuario?.rol === "EMPLEADO" && usuario.permisos.includes(permiso)),
      iniciar,
      salir: async () => {
        await accesoApi.salir().catch(() => undefined);
        setUsuario(null);
        router.replace("/ingresar/");
      },
      recargar,
    }),
    [usuario, cargando, ubicaciones, ubicacionId, iniciar, recargar, router],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion(): ContextoSesion {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("useSesion debe usarse dentro de SesionProvider");
  return contexto;
}
