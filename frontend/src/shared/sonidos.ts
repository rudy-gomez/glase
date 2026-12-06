/**
 * Sonidos cortos de la interfaz, sintetizados con Web Audio:
 * no se descargan archivos y pesan cero bytes.
 * Se pueden apagar guardando "glase-sonidos" = "no" en localStorage.
 */

let contexto: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (localStorage.getItem("glase-sonidos") === "no") return null;
  try {
    contexto ??= new AudioContext();
    if (contexto.state === "suspended") void contexto.resume();
    return contexto;
  } catch {
    return null;
  }
}

/** Una nota con ataque rápido y caída suave. */
function nota(ctx: AudioContext, frecuencia: number, inicio: number, duracion: number, volumen: number) {
  const osc = ctx.createOscillator();
  const brillo = ctx.createOscillator();
  const ganancia = ctx.createGain();

  osc.type = "sine";
  osc.frequency.value = frecuencia;
  // Un armónico suave le da timbre de campanita.
  brillo.type = "triangle";
  brillo.frequency.value = frecuencia * 2;
  const gananciaBrillo = ctx.createGain();
  gananciaBrillo.gain.value = 0.12;

  const t = ctx.currentTime + inicio;
  ganancia.gain.setValueAtTime(0, t);
  ganancia.gain.linearRampToValueAtTime(volumen, t + 0.012);
  ganancia.gain.exponentialRampToValueAtTime(0.0001, t + duracion);

  osc.connect(ganancia);
  brillo.connect(gananciaBrillo).connect(ganancia);
  ganancia.connect(ctx.destination);
  osc.start(t);
  brillo.start(t);
  osc.stop(t + duracion + 0.05);
  brillo.stop(t + duracion + 0.05);
}

/** Venta confirmada: arpegio corto y alegre (Do–Mi–Sol–Do). */
export function sonarExito() {
  const ctx = audio();
  if (!ctx) return;
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => nota(ctx, f, i * 0.085, i === 3 ? 0.9 : 0.35, 0.16));
}

/** Producto agregado al carrito: un "pop" suave y breve. */
export function sonarAgregar() {
  const ctx = audio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const ganancia = ctx.createGain();
  const t = ctx.currentTime;
  osc.type = "sine";
  osc.frequency.setValueAtTime(520, t);
  osc.frequency.exponentialRampToValueAtTime(880, t + 0.07);
  ganancia.gain.setValueAtTime(0, t);
  ganancia.gain.linearRampToValueAtTime(0.12, t + 0.008);
  ganancia.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
  osc.connect(ganancia).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.16);
}

/** Pedido nuevo desde una mesa: "ding-dong" de timbre, audible en un local con ruido. */
export function sonarTimbre() {
  const ctx = audio();
  if (!ctx) return;
  nota(ctx, 1318.5, 0, 0.6, 0.18);
  nota(ctx, 1046.5, 0.22, 0.9, 0.18);
}
