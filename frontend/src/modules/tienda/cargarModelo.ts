/**
 * Carga un modelo .glb con three.js. Todo se importa al momento de usarlo:
 * quien no toca «Ver en 3D» no descarga nada de esto.
 * Acepta modelos comprimidos con Draco o Meshopt (los que exportan Polycam, KIRI o Blender).
 */
export async function cargarModelo(url: string) {
  const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/loaders/DRACOLoader.js"),
    import("three/examples/jsm/libs/meshopt_decoder.module.js"),
  ]);

  const draco = new DRACOLoader().setDecoderPath("/draco/");
  const cargador = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);

  try {
    return await cargador.loadAsync(url);
  } finally {
    draco.dispose();
  }
}
