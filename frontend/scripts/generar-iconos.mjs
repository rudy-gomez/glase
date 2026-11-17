// Genera los PNG de la PWA a partir de los SVG (necesarios para instalar en Android e iOS).
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const carpeta = new URL("../public/iconos/", import.meta.url);
const icono = await readFile(new URL("icono.svg", carpeta));
const maskable = await readFile(new URL("maskable.svg", carpeta));

const salidas = [
  { fuente: icono, nombre: "icono-192.png", tamano: 192 },
  { fuente: icono, nombre: "icono-512.png", tamano: 512 },
  { fuente: maskable, nombre: "maskable-512.png", tamano: 512 },
  { fuente: maskable, nombre: "apple-touch-icon.png", tamano: 180 },
];

for (const { fuente, nombre, tamano } of salidas) {
  await sharp(fuente, { density: 600 }).resize(tamano, tamano).png().toFile(fileURLToPath(new URL(nombre, carpeta)));
  console.log(`Ícono generado: ${nombre}`);
}
