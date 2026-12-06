"use client";

import { useEffect, useRef, useState } from "react";
import { cargarModelo } from "./cargarModelo";

/**
 * Producto en 3D que se gira con el dedo. Se importa aparte (import dinámico),
 * así la carta abre ligera y three.js solo baja si alguien toca «Ver en 3D».
 */
export default function Visor3D({ url, alListo }: { url: string; alListo?: () => void }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<"cargando" | "listo" | "error">("cargando");
  const avisarListo = useRef(alListo);
  avisarListo.current = alListo;

  useEffect(() => {
    const nodo = contenedor.current;
    if (!nodo) return;
    let vigente = true;
    let limpiar = () => {};

    (async () => {
      const [THREE, { OrbitControls }, { RoomEnvironment }, gltf] = await Promise.all([
        import("three"),
        import("three/examples/jsm/controls/OrbitControls.js"),
        import("three/examples/jsm/environments/RoomEnvironment.js"),
        cargarModelo(url),
      ]);
      if (!vigente) return;

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      nodo.appendChild(renderer.domElement);

      const escena = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

      // Centra el modelo y lo ajusta a un tamaño conocido, venga en metros o centímetros.
      const modelo = gltf.scene;
      const caja = new THREE.Box3().setFromObject(modelo);
      const tamano = caja.getSize(new THREE.Vector3());
      const escala = 1 / Math.max(tamano.x, tamano.y, tamano.z, 1e-6);
      modelo.scale.setScalar(escala);
      caja.setFromObject(modelo);
      const centro = caja.getCenter(new THREE.Vector3());
      modelo.position.sub(new THREE.Vector3(centro.x, caja.min.y, centro.z));
      escena.add(modelo);

      // Sombra suave de contacto: un degradado en el piso, sin calcular sombras reales.
      const lienzo = document.createElement("canvas");
      lienzo.width = lienzo.height = 128;
      const ctx = lienzo.getContext("2d")!;
      const degradado = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      degradado.addColorStop(0, "rgba(40,25,15,0.35)");
      degradado.addColorStop(1, "rgba(40,25,15,0)");
      ctx.fillStyle = degradado;
      ctx.fillRect(0, 0, 128, 128);
      const sombra = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 1.4),
        new THREE.MeshBasicMaterial({
          map: new THREE.CanvasTexture(lienzo),
          transparent: true,
          depthWrite: false,
        }),
      );
      sombra.rotation.x = -Math.PI / 2;
      sombra.position.y = 0.001;
      escena.add(sombra);

      const alto = caja.getSize(new THREE.Vector3()).y;
      const camara = new THREE.PerspectiveCamera(35, 1, 0.01, 50);
      // Un poco más lejos: los productos altos (botellas, tortas de pisos) entran completos.
      camara.position.set(0, alto * 0.9 + 0.5, 2.4);

      const controles = new OrbitControls(camara, renderer.domElement);
      controles.target.set(0, alto * 0.45, 0);
      controles.enableDamping = true;
      controles.enablePan = false;
      controles.autoRotate = true;
      controles.autoRotateSpeed = 1.6;
      controles.minDistance = 0.8;
      controles.maxDistance = 3.5;
      controles.maxPolarAngle = Math.PI * 0.49;
      // Al tocarlo, deja de girar solo: el cliente manda.
      controles.addEventListener("start", () => (controles.autoRotate = false));

      const ajustar = () => {
        const { clientWidth: ancho, clientHeight: altoNodo } = nodo;
        renderer.setSize(ancho, altoNodo, false);
        renderer.domElement.style.width = "100%";
        renderer.domElement.style.height = "100%";
        camara.aspect = ancho / Math.max(altoNodo, 1);
        camara.updateProjectionMatrix();
      };
      const observador = new ResizeObserver(ajustar);
      observador.observe(nodo);
      ajustar();

      renderer.setAnimationLoop(() => {
        controles.update();
        renderer.render(escena, camara);
      });
      setEstado("listo");
      avisarListo.current?.();

      limpiar = () => {
        observador.disconnect();
        renderer.setAnimationLoop(null);
        controles.dispose();
        pmrem.dispose();
        escena.traverse((objeto) => {
          const malla = objeto as import("three").Mesh;
          malla.geometry?.dispose();
          const materiales = Array.isArray(malla.material)
            ? malla.material
            : malla.material
              ? [malla.material]
              : [];
          materiales.forEach((material) => material.dispose());
        });
        renderer.dispose();
        renderer.domElement.remove();
      };
    })().catch(() => vigente && setEstado("error"));

    return () => {
      vigente = false;
      limpiar();
    };
  }, [url]);

  return (
    <div ref={contenedor} className="relative size-full touch-none">
      {estado === "cargando" && (
        <div className="absolute inset-0 grid place-items-center">
          <span className="size-9 animate-spin rounded-full border-[3px] border-white/40 border-t-current" />
        </div>
      )}
      {estado === "error" && (
        <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm">
          No se pudo cargar el modelo 3D.
        </p>
      )}
    </div>
  );
}
