"use client";

import { Portal } from "@/shared/ui/Portal";
import { CameraOff, Keyboard, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type FormEvent, useEffect, useRef, useState } from "react";

interface PropsEscaner {
  abierto: boolean;
  alCerrar: () => void;
  alLeer: (codigo: string) => void;
}

// Formatos de los productos envasados que vende una pastelería.
const FORMATOS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"];

type Detector = { detect: (fuente: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/**
 * Escáner de código de barras con la cámara trasera del celular.
 * Usa BarcodeDetector del navegador si existe (Chrome en Android) y ZXing en los demás.
 * Si no hay cámara, permite escribir el código.
 */
export function Escaner({ abierto, alCerrar, alLeer }: PropsEscaner) {
  const video = useRef<HTMLVideoElement>(null);
  const [sinCamara, setSinCamara] = useState(false);
  const [manual, setManual] = useState("");

  useEffect(() => {
    if (!abierto) return;

    let activo = true;
    let flujo: MediaStream | undefined;
    let detenerZxing: (() => void) | undefined;

    const leido = (codigo: string) => {
      if (!activo) return;
      activo = false;
      navigator.vibrate?.(60);
      alLeer(codigo);
    };

    async function iniciar() {
      setSinCamara(false);

      try {
        flujo = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 } },
          audio: false,
        });
      } catch {
        setSinCamara(true);
        return;
      }

      if (!video.current || !activo) return;
      video.current.srcObject = flujo;
      await video.current.play().catch(() => undefined);

      const Nativo = (window as unknown as { BarcodeDetector?: new (o: object) => Detector }).BarcodeDetector;

      if (Nativo) {
        const detector = new Nativo({ formats: FORMATOS });
        const buscar = async () => {
          if (!activo || !video.current) return;
          const [codigo] = await detector.detect(video.current).catch(() => []);
          if (codigo?.rawValue) leido(codigo.rawValue);
          else requestAnimationFrame(buscar);
        };
        void buscar();
        return;
      }

      // Respaldo para Safari y Firefox.
      const { BrowserMultiFormatReader } = await import("@zxing/browser");
      const lector = new BrowserMultiFormatReader();
      const controles = await lector.decodeFromStream(flujo, video.current, (resultado) => {
        if (resultado) leido(resultado.getText());
      });
      detenerZxing = () => controles.stop();
    }

    void iniciar();

    return () => {
      activo = false;
      detenerZxing?.();
      flujo?.getTracks().forEach((pista) => pista.stop());
    };
  }, [abierto, alLeer]);

  function enviarManual(e: FormEvent) {
    e.preventDefault();
    if (manual.trim()) alLeer(manual.trim());
  }

  return (
    <Portal>
      <AnimatePresence>
        {abierto && (
          <motion.div
            className="fixed inset-0 z-[70] flex flex-col bg-chocolate-950 text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-label="Escanear código de barras"
          >
            <div className="zona-segura-arriba flex items-center justify-between px-4 py-3">
              <p className="font-bold">Escanear código</p>
              <button
                type="button"
                onClick={alCerrar}
                aria-label="Cerrar escáner"
                className="grid size-11 place-items-center rounded-full bg-white/10"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="relative flex-1 overflow-hidden">
              {sinCamara ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
                  <CameraOff className="size-10 text-white/60" />
                  <p className="font-semibold">No pudimos usar la cámara</p>
                  <p className="text-sm text-white/70">
                    Permite el acceso a la cámara o escribe el código debajo.
                  </p>
                </div>
              ) : (
                <>
                  <video ref={video} className="absolute inset-0 size-full object-cover" playsInline muted />
                  {/* Marco de lectura con línea animada */}
                  <div className="absolute inset-0 grid place-items-center">
                    <div className="relative h-40 w-[78%] max-w-sm rounded-3xl shadow-[0_0_0_9999px_rgb(28_13_8/0.55)] ring-2 ring-white/90">
                      <motion.div
                        className="absolute inset-x-4 h-0.5 rounded-full bg-cereza-500 shadow-[0_0_12px_2px_rgb(232_57_95/0.8)]"
                        animate={{ top: ["12%", "88%", "12%"] }}
                        transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                      />
                    </div>
                  </div>
                  <p className="absolute inset-x-0 bottom-6 text-center text-sm font-semibold text-white/85">
                    Apunta al código de barras del producto
                  </p>
                </>
              )}
            </div>

            <form
              onSubmit={enviarManual}
              className="zona-segura-abajo flex gap-2 bg-chocolate-950 px-4 pt-3 pb-4"
            >
              <div className="relative flex-1">
                <Keyboard className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-white/50" />
                <input
                  inputMode="numeric"
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                  placeholder="O escribe el código"
                  className="h-12 w-full rounded-xl bg-white/10 pr-3 pl-11 text-white placeholder:text-white/50 focus:ring-2 focus:ring-cereza-500 focus:outline-none"
                />
              </div>
              <button type="submit" className="h-12 rounded-xl bg-cereza-600 px-5 font-bold">
                Buscar
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
