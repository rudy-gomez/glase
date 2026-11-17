"use client";

import { ArrowRight, Eye, EyeOff, Package, ShieldCheck, Store } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { inicioPara } from "@/shared/layout/navegacion";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { Boton } from "@/shared/ui/Boton";
import { Campo } from "@/shared/ui/Campos";
import { Logo } from "@/shared/ui/Logo";
import { accesoApi } from "./api";

// Solo en desarrollo: atajos para la demostración (credenciales de prisma/seed.ts).
const DEMOS =
  process.env.NODE_ENV === "production"
    ? []
    : [
        { rol: "Administradora", email: "maria@dulce.pe", password: "Dulce2026" },
        { rol: "Cajero", email: "luis@dulce.pe", password: "Cajero2026" },
        { rol: "Superadmin", email: "admin@sweetly.pe", password: "Sweetly2026" },
      ];

const entrada = (retraso: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, delay: retraso, ease: [0.23, 1, 0.32, 1] as const },
});

/** Ingreso con fotografía pastelera y controles HTML sobre la escena. */
export function PantallaIngreso() {
  const router = useRouter();
  const { usuario, iniciar } = useSesion();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verPassword, setVerPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Con sesión iniciada no tiene sentido mostrar el formulario.
  useEffect(() => {
    if (usuario) router.replace(inicioPara(usuario.rol));
  }, [usuario, router]);

  async function ingresar(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Escribe tu correo y tu contraseña.");
      return;
    }

    setEnviando(true);
    try {
      await iniciar(await accesoApi.ingresar(email, password));
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : "No se pudo iniciar sesión.");
      setEnviando(false);
    }
  }

  return (
    <div className="login-escena relative min-h-dvh overflow-hidden text-chocolate-900">
      <div className="login-fotografia absolute inset-0" aria-hidden />
      <div className="login-velo absolute inset-0" aria-hidden />
      <div className="relative mx-auto grid min-h-dvh max-w-[1720px] items-center gap-10 px-5 py-7 sm:px-9 lg:grid-cols-[minmax(0,1fr)_minmax(400px,440px)] lg:gap-7 lg:px-14 lg:py-12">
        <div className="relative flex min-h-[260px] flex-col justify-start self-stretch pt-3 lg:pt-4">
          <motion.div {...entrada(0)}>
            <Logo className="login-logo" />
          </motion.div>
          <div className="mt-9 max-w-[620px] lg:mt-14">
            <motion.p
              {...entrada(0.04)}
              className="text-[11px] font-semibold tracking-[0.36em] text-chocolate-700 uppercase"
            >
              Tu pastelería más eficiente
            </motion.p>
            <motion.h1
              {...entrada(0.08)}
              className="mt-5 font-display text-[clamp(2.5rem,4.4vw,5rem)] leading-[0.99] font-bold tracking-[-0.05em]"
            >
              Tu pastelería,
              <br />
              <em className="font-display font-semibold text-cereza-700">hermosa y en orden.</em>
            </motion.h1>
            <motion.p
              {...entrada(0.12)}
              className="mt-5 max-w-[510px] text-base leading-relaxed text-chocolate-700 lg:text-xl"
            >
              Inventario, lotes, vencimientos, equipo y sucursales en una sola plataforma.
            </motion.p>
            <motion.div {...entrada(0.18)} className="mt-8 hidden max-w-[430px] space-y-4 lg:block">
              <div className="flex items-center gap-3">
                <span className="login-beneficio">
                  <Package />
                </span>
                <p>
                  <strong>Inventario al día</strong>
                  <small>Conoce tu stock en tiempo real.</small>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="login-beneficio">
                  <ShieldCheck />
                </span>
                <p>
                  <strong>Control por lotes y vencimientos</strong>
                  <small>Reduce pérdidas y mantén la calidad.</small>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="login-beneficio">
                  <Store />
                </span>
                <p>
                  <strong>Multi-sucursal</strong>
                  <small>Gestiona todas tus tiendas desde un solo lugar.</small>
                </p>
              </div>
            </motion.div>
          </div>
        </div>
        <div className="relative flex items-center justify-center lg:justify-end">
          <motion.section
            {...entrada(0.15)}
            aria-labelledby="titulo-ingreso"
            className="login-tarjeta zona-segura-abajo w-full max-w-[520px] rounded-[30px] px-6 py-8 sm:px-10 sm:py-11"
          >
            <h2
              id="titulo-ingreso"
              className="font-display text-[36px] leading-[0.98] font-semibold tracking-[-0.04em] sm:text-[48px]"
            >
              Bienvenida
              <br />
              de nuevo <span className="font-sans text-cereza-600">♡</span>
            </h2>
            <p className="mt-3 text-[15px] text-chocolate-500">
              Ingresa para continuar con la magia de Sweetly.
            </p>

            <form onSubmit={ingresar} className="mt-7 flex flex-col gap-4" noValidate>
              <Campo
                etiqueta="Correo"
                type="email"
                autoComplete="username"
                inputMode="email"
                placeholder="nombre@tunegocio.pe"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Campo
                etiqueta="Contraseña"
                type={verPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                accesorio={
                  <button
                    type="button"
                    onClick={() => setVerPassword(!verPassword)}
                    aria-label={verPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    aria-pressed={verPassword}
                    className="grid size-9 place-items-center rounded-lg text-chocolate-500 hover:bg-chocolate-100"
                  >
                    {verPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                  </button>
                }
              />

              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl bg-cereza-50 px-4 py-3 text-sm font-medium text-cereza-700"
                  role="alert"
                >
                  {error}
                </motion.p>
              )}

              <Boton type="submit" tamano="lg" ancho cargando={enviando} className="mt-1">
                Ingresar
                <ArrowRight className="size-5" />
              </Boton>
            </form>

            <p className="mt-5 text-center text-sm text-chocolate-500">
              ¿Olvidaste tu contraseña? Tu administrador puede darte una credencial temporal.
            </p>

            {DEMOS.length > 0 && (
              <div className="mt-6 border-t border-dashed border-chocolate-200 pt-5">
                <p className="text-xs font-medium text-chocolate-500">Cuentas de demostración</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {DEMOS.map((demo) => (
                    <button
                      key={demo.email}
                      type="button"
                      onClick={() => {
                        setEmail(demo.email);
                        setPassword(demo.password);
                        setError(null);
                      }}
                      className="presionable rounded-full bg-harina px-3 py-1.5 text-sm font-medium ring-1 ring-chocolate-200 ring-inset hover:ring-cereza-500"
                    >
                      {demo.rol}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.section>
        </div>
      </div>
    </div>
  );
}
