"use client";

import { ArrowRight, BarChart3, Eye, EyeOff, LockKeyhole, Mail, Package, ShoppingCart } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { inicioPara } from "@/shared/layout/navegacion";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { Isotipo } from "@/shared/ui/Logo";
import { accesoApi } from "./api";
import { IngresoGoogle } from "./IngresoGoogle";
import styles from "./PantallaIngreso.module.css";

const CLAVE_CORREO = "glase.correoRecordado";

const beneficios = [
  { icono: ShoppingCart, titulo: "Ventas", detalle: "eficientes" },
  { icono: Package, titulo: "Inventario", detalle: "en tiempo real" },
  { icono: BarChart3, titulo: "Reportes", detalle: "claros" },
];

export function PantallaIngreso() {
  const router = useRouter();
  const { usuario, iniciar } = useSesion();
  const reducirMovimiento = useReducedMotion();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recordarme, setRecordarme] = useState(false);
  const [verPassword, setVerPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE_CORREO);
      if (guardado) {
        setEmail(guardado);
        setRecordarme(true);
      }
    } catch {
      // El formulario sigue funcionando sin almacenamiento local.
    }
  }, []);

  useEffect(() => {
    if (usuario) router.replace(inicioPara(usuario.rol));
  }, [usuario, router]);

  async function ingresar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setAviso(null);

    if (!email.trim() || !password) {
      setError("Escribe tu correo y tu contraseña.");
      return;
    }

    setEnviando(true);
    try {
      await iniciar(await accesoApi.ingresar(email.trim(), password));
      try {
        if (recordarme) localStorage.setItem(CLAVE_CORREO, email.trim());
        else localStorage.removeItem(CLAVE_CORREO);
      } catch {
        // Recordar el correo es opcional.
      }
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : "No se pudo iniciar sesión.");
      setEnviando(false);
    }
  }

  // CA-11.7: Google confirma la cuenta; solo entran correos ya registrados.
  async function ingresarConGoogle(credencial: string) {
    setError(null);
    setAviso(null);
    setEnviando(true);
    try {
      await iniciar(await accesoApi.ingresarConGoogle(credencial));
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : "No se pudo ingresar con Google.");
      setEnviando(false);
    }
  }

  const aparicion = (delay: number) => ({
    initial: reducirMovimiento ? false : { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <main className={styles.pantalla}>
      <div className={styles.ambiente} aria-hidden="true" />
      <div className={styles.fotografia} aria-hidden="true" />
      <div className={styles.contenido}>
        <section className={styles.presentacion} aria-label="Glasé, sistema de gestión">
          <motion.div {...aparicion(0)} className={styles.marca}>
            <Isotipo className={styles.isotipo} />
            <div>
              <strong>Glasé</strong>
              <span>Pastelería &amp; Repostería</span>
            </div>
          </motion.div>

          <div className={styles.mensaje}>
            <motion.p {...aparicion(0.06)} className={styles.eyebrow}>
              Sistema de gestión <span />
            </motion.p>
            <motion.h1 {...aparicion(0.11)}>
              Gestiona tu <em>pastelería</em>
            </motion.h1>
            <motion.p {...aparicion(0.17)} className={styles.descripcion}>
              Controla ventas, inventario, producción y sucursales en un solo lugar.
            </motion.p>
            <motion.div {...aparicion(0.23)} className={styles.beneficios}>
              {beneficios.map(({ icono: Icono, titulo, detalle }) => (
                <div key={titulo} className={styles.beneficio}>
                  <span className={styles.beneficioIcono}><Icono size={27} strokeWidth={1.8} /></span>
                  <span>{titulo}<br />{detalle}</span>
                </div>
              ))}
            </motion.div>
          </div>
        </section>

        <motion.section {...aparicion(0.18)} className={styles.tarjeta} aria-labelledby="titulo-ingreso">
          <span className={styles.esquina} aria-hidden="true" />
          <div className={styles.tarjetaContenido}>
            <header className={styles.encabezado}>
              <h2 id="titulo-ingreso">Bienvenido a <em>Glasé</em></h2>
              <p>Ingresa a tu cuenta para continuar</p>
            </header>

            <form onSubmit={ingresar} className={styles.formulario} noValidate>
              <div className={styles.campo}>
                <label htmlFor="login-email"><Mail size={19} strokeWidth={1.9} /> Correo electrónico</label>
                <input
                  id="login-email"
                  type="email"
                  inputMode="email"
                  autoComplete="username"
                  placeholder="nombre@tunegocio.pe"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(null); }}
                  aria-invalid={Boolean(error)}
                />
              </div>

              <div className={styles.campo}>
                <label htmlFor="login-password"><LockKeyhole size={19} strokeWidth={1.9} /> Contraseña</label>
                <div className={styles.passwordWrap}>
                  <input
                    id="login-password"
                    type={verPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Tu contraseña"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(null); }}
                    aria-invalid={Boolean(error)}
                  />
                  <button type="button" className={styles.verPassword} onClick={() => setVerPassword((actual) => !actual)} aria-label={verPassword ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={verPassword}>
                    {verPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <div className={styles.opciones}>
                <label className={styles.recordarme}>
                  <input type="checkbox" checked={recordarme} onChange={(e) => setRecordarme(e.target.checked)} />
                  <span>Recordarme</span>
                </label>
                <button type="button" className={styles.enlace} onClick={() => { setError(null); setAviso("Solicita a tu administrador una credencial temporal para recuperar el acceso."); }}>
                  ¿Olvidaste tu contraseña?
                </button>
              </div>

              {(error || aviso) && (
                <motion.p initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className={`${styles.feedback} ${error ? styles.feedbackError : ""}`} role={error ? "alert" : "status"}>
                  {error || aviso}
                </motion.p>
              )}

              <button type="submit" className={styles.ingresar} disabled={enviando} aria-busy={enviando}>
                <span>{enviando ? "Ingresando…" : "Ingresar"}</span>
                <ArrowRight size={21} strokeWidth={1.8} />
              </button>
            </form>

            <div className={styles.divisor}><span>o</span></div>
            <IngresoGoogle alCredencial={ingresarConGoogle}>
              {(listo, abrirGoogle) => (
            <button type="button" className={styles.google} disabled={enviando} onClick={() => { if (listo) { abrirGoogle(); return; } setError(null); setAviso("El acceso con Google estará disponible cuando se complete su integración."); }}>
              <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.23 5.48-4.69 7.18l7.73 6C44.49 38.03 46.98 31.89 46.98 24.55z"/><path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.77-4.59l-7.98-6.2A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.97 6.19C6.51 42.62 14.62 48 24 48z"/></svg>
              Continuar con Google
            </button>
              )}
            </IngresoGoogle>
          </div>
        </motion.section>
      </div>
    </main>
  );
}
