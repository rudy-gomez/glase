"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/*
 * Torta artesanal modelada con geometrías simples de Three.js:
 * bizcocho de chocolate con relleno de crema, ganache brillante que chorrea,
 * un segundo piso de vainilla con glaseado de fresa, rosetas, grageas y la cereza del logo.
 * Se carga aparte (import dinámico) para no retrasar el formulario de ingreso.
 */

const COLORES = {
  plato: "#fbf7f4",
  bizcocho: "#5b2f1f",
  relleno: "#f7e6cf",
  ganache: "#2c140c",
  vainilla: "#f3dcc0",
  glaseado: "#e04b70",
  crema: "#fbf0e1",
  cereza: "#c4163a",
  tallo: "#5a3b2a",
  grageas: ["#f7e6cf", "#e8395f", "#f9c2cf", "#ffffff", "#e08a1e"],
};

/** Número pseudoaleatorio estable: la torta se ve igual en cada carga. */
function aleatorio(semilla: number) {
  const x = Math.sin(semilla * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

/** Gotas que caen por el borde de un piso. */
function Goteo({
  radio,
  alto,
  cantidad,
  color,
  semilla,
}: {
  radio: number;
  alto: number;
  cantidad: number;
  color: string;
  semilla: number;
}) {
  const gotas = useMemo(
    () =>
      Array.from({ length: cantidad }, (_, i) => {
        const angulo = (i / cantidad) * Math.PI * 2 + aleatorio(semilla + i) * 0.2;
        const largo = 0.12 + aleatorio(semilla + i * 3) * alto;
        const grosor = 0.06 + aleatorio(semilla + i * 7) * 0.035;
        return { angulo, largo, grosor };
      }),
    [radio, alto, cantidad, semilla],
  );

  return (
    <>
      {gotas.map(({ angulo, largo, grosor }, i) => (
        <mesh key={i} position={[Math.cos(angulo) * radio, -largo / 2, Math.sin(angulo) * radio]}>
          <capsuleGeometry args={[grosor, largo, 6, 12]} />
          <meshPhysicalMaterial color={color} roughness={0.22} clearcoat={0.9} clearcoatRoughness={0.15} />
        </mesh>
      ))}
    </>
  );
}

/** Roseta de crema hecha con manga: una gota achatada con punta. */
function Roseta({ posicion, escala = 1 }: { posicion: [number, number, number]; escala?: number }) {
  return (
    <group position={posicion} scale={escala}>
      <mesh scale={[1, 0.75, 1]}>
        <sphereGeometry args={[0.13, 20, 16]} />
        <meshStandardMaterial color={COLORES.crema} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.1, 0]}>
        <coneGeometry args={[0.08, 0.14, 16]} />
        <meshStandardMaterial color={COLORES.crema} roughness={0.6} />
      </mesh>
    </group>
  );
}

function Grageas({ cantidad }: { cantidad: number }) {
  const malla = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const instancia = malla.current;
    if (!instancia) return;

    const ayudante = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < cantidad; i++) {
      // Sobre el piso de abajo, fuera del área que ocupa el piso de arriba.
      const angulo = aleatorio(i) * Math.PI * 2;
      const radio = 0.95 + aleatorio(i + 50) * 0.3;
      ayudante.position.set(Math.cos(angulo) * radio, 0.02, Math.sin(angulo) * radio);
      ayudante.rotation.set(Math.PI / 2, 0, aleatorio(i + 99) * Math.PI);
      ayudante.updateMatrix();
      instancia.setMatrixAt(i, ayudante.matrix);
      instancia.setColorAt(i, color.set(COLORES.grageas[i % COLORES.grageas.length]!));
    }

    instancia.instanceMatrix.needsUpdate = true;
    if (instancia.instanceColor) instancia.instanceColor.needsUpdate = true;
  }, [cantidad]);

  return (
    <instancedMesh ref={malla} args={[undefined, undefined, cantidad]}>
      <capsuleGeometry args={[0.018, 0.07, 4, 8]} />
      <meshStandardMaterial roughness={0.45} />
    </instancedMesh>
  );
}

function Torta({ quieta }: { quieta: boolean }) {
  const inclinacion = useRef<THREE.Group>(null);
  const giro = useRef<THREE.Group>(null);
  const puntero = useRef({ x: 0, y: 0 });

  // El cursor inclina la torta con suavidad; en el celular se queda con el giro lento.
  useEffect(() => {
    const mover = (e: PointerEvent) => {
      puntero.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      puntero.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", mover);
    return () => window.removeEventListener("pointermove", mover);
  }, []);

  useFrame((estado, delta) => {
    if (!inclinacion.current || !giro.current) return;

    if (!quieta) {
      giro.current.rotation.y += delta * 0.16;
      inclinacion.current.position.y = Math.sin(estado.clock.elapsedTime * 0.9) * 0.05;
    }

    // Interpolación amortiguada hacia la inclinación que pide el cursor.
    const objetivoX = 0.1 + puntero.current.y * 0.1;
    const objetivoZ = -puntero.current.x * 0.08;
    inclinacion.current.rotation.x += (objetivoX - inclinacion.current.rotation.x) * Math.min(1, delta * 3);
    inclinacion.current.rotation.z += (objetivoZ - inclinacion.current.rotation.z) * Math.min(1, delta * 3);
  });

  const rosetasAbajo = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const angulo = (i / 12) * Math.PI * 2;
        return [Math.cos(angulo) * 1.18, 0.1, Math.sin(angulo) * 1.18] as [number, number, number];
      }),
    [],
  );

  return (
    <group ref={inclinacion}>
      <group ref={giro} position={[0, -0.75, 0]}>
        {/* Plato */}
        <mesh position={[0, -0.04, 0]}>
          <cylinderGeometry args={[1.7, 1.6, 0.07, 64]} />
          <meshPhysicalMaterial color={COLORES.plato} roughness={0.3} clearcoat={0.6} />
        </mesh>

        {/* Piso de abajo: bizcocho de chocolate con relleno de crema */}
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[1.32, 1.32, 0.9, 64]} />
          <meshStandardMaterial color={COLORES.bizcocho} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[1.335, 1.335, 0.1, 64]} />
          <meshStandardMaterial color={COLORES.relleno} roughness={0.7} />
        </mesh>

        {/* Ganache sobre el piso de abajo */}
        <group position={[0, 0.92, 0]}>
          <mesh>
            <cylinderGeometry args={[1.36, 1.36, 0.08, 64]} />
            <meshPhysicalMaterial
              color={COLORES.ganache}
              roughness={0.2}
              clearcoat={1}
              clearcoatRoughness={0.1}
            />
          </mesh>
          <Goteo radio={1.33} alto={0.42} cantidad={22} color={COLORES.ganache} semilla={3} />
          <Grageas cantidad={70} />
          {rosetasAbajo.map((posicion, i) => (
            <Roseta key={i} posicion={posicion} escala={0.8} />
          ))}
        </group>

        {/* Piso de arriba: vainilla con glaseado de fresa */}
        <mesh position={[0, 1.27, 0]}>
          <cylinderGeometry args={[0.82, 0.82, 0.62, 64]} />
          <meshStandardMaterial color={COLORES.vainilla} roughness={0.8} />
        </mesh>
        <group position={[0, 1.6, 0]}>
          <mesh>
            <cylinderGeometry args={[0.85, 0.85, 0.07, 64]} />
            <meshPhysicalMaterial
              color={COLORES.glaseado}
              roughness={0.25}
              clearcoat={1}
              clearcoatRoughness={0.12}
            />
          </mesh>
          <Goteo radio={0.82} alto={0.3} cantidad={14} color={COLORES.glaseado} semilla={11} />
        </group>

        {/* Remolino de merengue y la cereza */}
        <group position={[0, 1.7, 0]}>
          {[0.42, 0.3, 0.18].map((radio, i) => (
            <mesh key={radio} position={[0, i * 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[radio, 0.11 - i * 0.015, 18, 48]} />
              <meshStandardMaterial color={COLORES.crema} roughness={0.55} />
            </mesh>
          ))}
          <mesh position={[0, 0.58, 0]}>
            <sphereGeometry args={[0.2, 32, 32]} />
            <meshPhysicalMaterial
              color={COLORES.cereza}
              roughness={0.12}
              clearcoat={1}
              clearcoatRoughness={0.05}
            />
          </mesh>
          <mesh position={[0.04, 0.8, 0]} rotation={[0, 0, -0.35]}>
            <cylinderGeometry args={[0.016, 0.02, 0.2, 8]} />
            <meshStandardMaterial color={COLORES.tallo} roughness={0.7} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/**
 * Encuadre: aleja la cámara lo necesario para que la torta quepa completa,
 * sea cual sea la proporción del espacio (columna alta en escritorio, franja ancha en el celular).
 */
function Encuadre() {
  const { camera, size } = useThree();

  useEffect(() => {
    const perspectiva = camera as THREE.PerspectiveCamera;
    const aspecto = size.width / size.height;
    const mitadVertical = THREE.MathUtils.degToRad(perspectiva.fov / 2);
    const mitadHorizontal = Math.atan(Math.tan(mitadVertical) * aspecto);

    // La torta mide unos 3.6 de ancho y 3.4 de alto; se deja un margen alrededor.
    const distancia = Math.max(2.1 / Math.tan(mitadHorizontal), 2.2 / Math.tan(mitadVertical));
    perspectiva.position.set(0, distancia * 0.3, distancia);
    perspectiva.lookAt(0, 0.2, 0);
    perspectiva.updateProjectionMatrix();
  }, [camera, size]);

  return null;
}

/** Sombra suave bajo el plato, sin el costo de sombras en tiempo real. */
function SombraDeContacto() {
  const textura = useMemo(() => {
    const lienzo = document.createElement("canvas");
    lienzo.width = lienzo.height = 128;
    const contexto = lienzo.getContext("2d")!;
    const degradado = contexto.createRadialGradient(64, 64, 0, 64, 64, 64);
    degradado.addColorStop(0, "rgba(0,0,0,0.55)");
    degradado.addColorStop(1, "rgba(0,0,0,0)");
    contexto.fillStyle = degradado;
    contexto.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(lienzo);
  }, []);

  return (
    <mesh position={[0, -0.82, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[4.6, 4.6]} />
      <meshBasicMaterial map={textura} transparent depthWrite={false} />
    </mesh>
  );
}

export default function TortaEscena({ quieta, alCargar }: { quieta: boolean; alCargar?: () => void }) {
  const [visible, setVisible] = useState(true);

  // Si la pestaña no se ve, no se dibuja: ahorra batería.
  useEffect(() => {
    const cambiar = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", cambiar);
    return () => document.removeEventListener("visibilitychange", cambiar);
  }, []);

  return (
    <Canvas
      camera={{ position: [0, 2.9, 9.2], fov: 30 }}
      dpr={[1, 1.75]}
      frameloop={quieta || !visible ? "demand" : "always"}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      onCreated={() => alCargar?.()}
      aria-hidden
    >
      <hemisphereLight args={["#fff1e6", "#2a140d", 0.7]} />
      <directionalLight position={[3, 5, 4]} intensity={2.3} color="#fff3e4" />
      <directionalLight position={[-4, 2.5, 2]} intensity={0.5} color="#f9c2cf" />
      <pointLight position={[-3.5, 2, -3]} intensity={26} color="#e8395f" />
      <Encuadre />
      <Torta quieta={quieta} />
      <SombraDeContacto />
    </Canvas>
  );
}
