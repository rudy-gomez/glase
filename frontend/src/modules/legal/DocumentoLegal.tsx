import Link from "next/link";
import type { ReactNode } from "react";
import { Isotipo } from "@/shared/ui/Logo";

export const CORREO_CONTACTO = "rudygb2030@gmail.com";
export const ACTUALIZADO = "3 de diciembre de 2026";

export interface Seccion {
  id: string;
  titulo: string;
  contenido: ReactNode;
}

/** Plantilla de las páginas legales públicas: cabecera, índice y secciones numeradas. */
export function DocumentoLegal({
  titulo,
  resumen,
  destacados,
  secciones,
  otro,
}: {
  titulo: string;
  resumen: ReactNode;
  destacados: { titulo: string; texto: string }[];
  secciones: Seccion[];
  otro: { href: string; texto: string };
}) {
  return (
    <div className="min-h-dvh bg-harina text-chocolate-900">
      <header className="sticky top-0 z-10 border-b border-chocolate-100 bg-harina/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <Isotipo className="size-9" />
            <span className="text-[21px] font-bold tracking-[-0.04em]">Glasé</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm font-semibold">
            <Link href={otro.href} className="hidden rounded-full px-3.5 py-2 text-chocolate-600 hover:bg-white sm:block">
              {otro.texto}
            </Link>
            <Link href="/ingresar/" className="rounded-full bg-hoja-800 px-4 py-2 text-white hover:bg-hoja-900">
              Ingresar
            </Link>
          </nav>
        </div>
      </header>

      <section className="border-b border-chocolate-100 bg-gradient-to-b from-white to-harina">
        <div className="mx-auto max-w-[1120px] px-5 pt-12 pb-10 lg:px-8 lg:pt-16">
          <p className="text-xs font-semibold tracking-[0.12em] text-cereza-600 uppercase">Documento legal</p>
          <h1 className="mt-2 font-display text-[38px] leading-tight font-semibold tracking-[-0.03em] lg:text-[52px]">
            {titulo}
          </h1>
          <p className="mt-2 text-sm text-chocolate-500">Última actualización: {ACTUALIZADO}</p>
          <div className="mt-5 max-w-[72ch] text-[15px] leading-7 text-chocolate-700 lg:text-base">{resumen}</div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {destacados.map((d) => (
              <div key={d.titulo} className="rounded-2xl bg-white p-4 ring-1 ring-chocolate-100">
                <p className="text-sm font-semibold text-chocolate-900">{d.titulo}</p>
                <p className="mt-1 text-[13px] leading-5 text-chocolate-600">{d.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-[1120px] gap-10 px-5 py-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:px-8 lg:py-14">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-chocolate-500 uppercase">Contenido</p>
          <ol className="flex flex-col gap-0.5 text-sm">
            {secciones.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex gap-2.5 rounded-lg px-2.5 py-1.5 text-chocolate-600 hover:bg-white hover:text-chocolate-900"
                >
                  <span className="cifra w-5 shrink-0 text-chocolate-400">{i + 1}.</span>
                  {s.titulo}
                </a>
              </li>
            ))}
          </ol>
        </aside>

        <article className="flex flex-col gap-10">
          {secciones.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h2 className="flex items-baseline gap-3 font-display text-[24px] font-semibold tracking-[-0.02em] lg:text-[28px]">
                <span className="cifra text-[18px] text-cereza-500">{String(i + 1).padStart(2, "0")}</span>
                {s.titulo}
              </h2>
              <div className="mt-3 text-[15px] leading-7 text-chocolate-700 [&_a]:font-semibold [&_a]:text-cereza-600 [&_a]:underline [&_li]:mt-1.5 [&_li]:pl-1 [&_p+p]:mt-3 [&_p+ul]:mt-2 [&_strong]:font-semibold [&_strong]:text-chocolate-900 [&_ul]:list-disc [&_ul]:pl-5 [&_ul+p]:mt-3">{s.contenido}</div>
            </section>
          ))}

          <div className="rounded-3xl bg-hoja-800 p-6 text-white lg:p-8">
            <p className="font-display text-[22px] font-semibold">¿Tienes preguntas?</p>
            <p className="mt-1 text-sm text-white/80">
              Escríbenos y te responderemos en un plazo máximo de 10 días hábiles.
            </p>
            <a
              href={`mailto:${CORREO_CONTACTO}`}
              className="mt-4 inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-hoja-900"
            >
              {CORREO_CONTACTO}
            </a>
          </div>
        </article>
      </div>

      <footer className="border-t border-chocolate-100">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-chocolate-500 lg:px-8">
          <p>© 2026 Glasé · Ayacucho, Perú</p>
          <div className="flex gap-4">
            <Link href="/privacidad/" className="hover:text-chocolate-900">
              Privacidad
            </Link>
            <Link href="/terminos/" className="hover:text-chocolate-900">
              Términos
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
