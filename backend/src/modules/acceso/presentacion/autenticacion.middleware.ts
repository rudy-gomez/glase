import type { CookieOptions, NextFunction, Request, RequestHandler, Response } from "express";
import type { ActorDeNegocio, Rol } from "../../../shared/dominio/actor";
import { sinPermiso } from "../../../shared/dominio/errores";
import { manejar } from "../../../shared/http/async";
import type { ResolverSesion } from "../aplicacion/resolver-sesion";
import { DURACION_SESION_MS } from "../aplicacion/iniciar-sesion";
import { cambioPasswordRequerido } from "../dominio/errores";
import { type Permiso, tienePermiso } from "../dominio/permisos";

export const COOKIE_SESION = "sweetly_sid";

export function opcionesCookie(produccion: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure: produccion,
    sameSite: "lax",
    path: "/",
    maxAge: DURACION_SESION_MS,
  };
}

// Rutas que se permiten mientras el usuario tiene una contraseña temporal (CA-11.4).
const PERMITIDAS_CON_TEMPORAL = ["/auth/me", "/auth/logout", "/auth/cambiar-password"];

/** Datos de la sesión que el middleware deja en `res.locals`. */
export interface LocalesSesion {
  sesionId: string;
}

/**
 * Middleware de seguridad que comparten todos los módulos.
 * Se construye una vez en composition.ts con el caso de uso ResolverSesion.
 */
export function crearSeguridad(resolverSesion: ResolverSesion) {
  const requiereSesion: RequestHandler = manejar(async (req, res, next) => {
    const sesion = await resolverSesion.ejecutar(req.cookies?.[COOKIE_SESION]);

    const ruta = req.originalUrl.split("?")[0]!.replace(/^\/api\/v1/, "");
    if (sesion.usuario.debeCambiarPassword && !PERMITIDAS_CON_TEMPORAL.includes(ruta)) {
      throw cambioPasswordRequerido();
    }

    req.actor = sesion.actor;
    res.locals.sesionId = sesion.sesionId;
    res.locals.usuario = sesion.usuario;
    next();
  });

  function requiereRol(...roles: Rol[]): RequestHandler {
    return (req, _res, next) => {
      if (!req.actor || !roles.includes(req.actor.rol)) {
        next(sinPermiso());
        return;
      }
      next();
    };
  }

  function requierePermiso(permiso: Permiso): RequestHandler {
    return (req, _res, next) => {
      if (!req.actor || !tienePermiso(req.actor, permiso)) {
        next(sinPermiso());
        return;
      }
      next();
    };
  }

  /** Administrador o empleado; el superadministrador no opera dentro de un negocio. */
  const requiereNegocio = requiereRol("ADMIN", "EMPLEADO");

  return { resolverSesion, requiereSesion, requiereRol, requierePermiso, requiereNegocio };
}

export type Seguridad = ReturnType<typeof crearSeguridad>;

/** Devuelve el actor con negocio garantizado; usar después de `requiereNegocio`. */
export function actorDeNegocio(req: Request): ActorDeNegocio {
  const actor = req.actor;

  if (!actor?.negocioId) {
    throw sinPermiso();
  }

  return actor as ActorDeNegocio;
}

export function sesionActual(res: Response): string {
  return res.locals.sesionId as string;
}

export type Siguiente = NextFunction;
