/**
 * Reduce una imagen en el navegador antes de subirla: el lado mayor queda en
 * `ladoMaximo` píxeles y se guarda en WebP. Una foto de celular de 4 MB
 * suele quedar por debajo de 300 KB, así la carta pública carga rápido.
 */
export async function comprimirImagen(archivo: File, ladoMaximo: number, calidad = 0.85): Promise<Blob> {
  const mapa = await createImageBitmap(archivo);
  const escala = Math.min(1, ladoMaximo / Math.max(mapa.width, mapa.height));
  const ancho = Math.round(mapa.width * escala);
  const alto = Math.round(mapa.height * escala);

  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext("2d");
  if (!contexto) throw new Error("El navegador no permite procesar la imagen.");
  contexto.drawImage(mapa, 0, 0, ancho, alto);
  mapa.close();

  const resultado = await new Promise<Blob | null>((resolver) =>
    lienzo.toBlob(resolver, "image/webp", calidad),
  );
  // Navegadores sin WebP: se sube el original (la API también acepta JPG y PNG).
  return resultado && resultado.type === "image/webp" ? resultado : archivo;
}
