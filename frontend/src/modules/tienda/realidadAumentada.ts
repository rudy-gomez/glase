import { cargarModelo } from "./cargarModelo";

export type SoporteRA = "android" | "ios" | null;

/**
 * «Ver en tu mesa»: abre el visor de realidad aumentada del propio teléfono,
 * sin instalar ninguna app.
 * - Android: Scene Viewer de Google con la dirección del .glb.
 * - iPhone: AR Quick Look de Apple; el .usdz se genera aquí mismo a partir del .glb.
 */
export function soporteRealidadAumentada(): SoporteRA {
  if (typeof window === "undefined") return null;
  if (/android/i.test(navigator.userAgent)) return "android";
  const enlace = document.createElement("a");
  return enlace.relList?.supports?.("ar") ? "ios" : null;
}

export function abrirEnAndroid(urlModelo: string, titulo: string) {
  const volver = window.location.href;
  const parametros = new URLSearchParams({ file: urlModelo, mode: "ar_preferred", title: titulo });
  window.location.href =
    `intent://arvr.google.com/scene-viewer/1.0?${parametros.toString()}` +
    "#Intent;scheme=https;package=com.google.android.googlequicksearchbox;" +
    `action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(volver)};end;`;
}

export async function abrirEnIphone(urlModelo: string) {
  const [{ scene }, { USDZExporter }] = await Promise.all([
    cargarModelo(urlModelo),
    import("three/examples/jsm/exporters/USDZExporter.js"),
  ]);
  const usdz = await new USDZExporter().parseAsync(scene);
  const url = URL.createObjectURL(new Blob([new Uint8Array(usdz)], { type: "model/vnd.usdz+zip" }));

  // Quick Look exige un enlace rel="ar" que contenga una imagen.
  const enlace = document.createElement("a");
  enlace.rel = "ar";
  enlace.href = url;
  enlace.appendChild(document.createElement("img"));
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
