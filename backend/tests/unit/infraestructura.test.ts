import { NoSuchKey, S3Client } from "@aws-sdk/client-s3";
import { BlockBlobClient } from "@azure/storage-blob";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImagenesAzure } from "../../src/modules/catalogo/infraestructura/imagenes-azure";
import { ImagenesR2 } from "../../src/modules/catalogo/infraestructura/imagenes-r2";

const config = { accountId: "cuenta", accessKeyId: "id", secretAccessKey: "secreto", bucket: "fotos" };

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Adaptador de fotos en la nube (S3/R2)", () => {
  it("guarda la foto en el bucket configurado", async () => {
    const enviar = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({} as never);

    await new ImagenesR2(config).guardar("negocio/foto.webp", Buffer.from("x"), "image/webp");

    const comando = enviar.mock.calls[0]?.[0] as unknown as { input: Record<string, unknown> };
    expect(comando.input).toMatchObject({ Bucket: "fotos", Key: "negocio/foto.webp", ContentType: "image/webp" });
  });

  it("devuelve el contenido y el tipo de una foto guardada", async () => {
    vi.spyOn(S3Client.prototype, "send").mockResolvedValue({
      Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) },
      ContentType: "image/png",
    } as never);

    const foto = await new ImagenesR2(config).obtener("negocio/foto.png");

    expect(foto).toEqual({ contenido: Buffer.from([1, 2, 3]), tipo: "image/png" });
  });

  it("devuelve null si la foto no existe", async () => {
    vi.spyOn(S3Client.prototype, "send").mockRejectedValue(new NoSuchKey({ message: "no", $metadata: {} }));

    expect(await new ImagenesR2(config).obtener("no-existe")).toBeNull();
  });

  it("propaga otros errores del servicio", async () => {
    vi.spyOn(S3Client.prototype, "send").mockRejectedValue(new Error("sin red"));

    await expect(new ImagenesR2(config).obtener("x")).rejects.toThrow("sin red");
  });
});

describe("Adaptador de fotos en Azure Blob Storage", () => {
  const configAzure = {
    cadenaConexion:
      "DefaultEndpointsProtocol=https;AccountName=cuenta;AccountKey=Y2xhdmU=;EndpointSuffix=core.windows.net",
    contenedor: "fotos",
  };

  it("guarda la foto en el contenedor con su tipo", async () => {
    const subir = vi.spyOn(BlockBlobClient.prototype, "uploadData").mockResolvedValue({} as never);

    await new ImagenesAzure(configAzure).guardar("negocio/foto.webp", Buffer.from("x"), "image/webp");

    expect(subir).toHaveBeenCalledWith(Buffer.from("x"), { blobHTTPHeaders: { blobContentType: "image/webp" } });
  });

  it("devuelve el contenido y el tipo de una foto guardada", async () => {
    vi.spyOn(BlockBlobClient.prototype, "downloadToBuffer").mockResolvedValue(Buffer.from([1, 2, 3]));
    vi.spyOn(BlockBlobClient.prototype, "getProperties").mockResolvedValue({ contentType: "image/png" } as never);

    const foto = await new ImagenesAzure(configAzure).obtener("negocio/foto.png");

    expect(foto).toEqual({ contenido: Buffer.from([1, 2, 3]), tipo: "image/png" });
  });

  it("usa JPEG si el blob no tiene tipo guardado", async () => {
    vi.spyOn(BlockBlobClient.prototype, "downloadToBuffer").mockResolvedValue(Buffer.from([9]));
    vi.spyOn(BlockBlobClient.prototype, "getProperties").mockResolvedValue({} as never);

    expect(await new ImagenesAzure(configAzure).obtener("x")).toEqual({
      contenido: Buffer.from([9]),
      tipo: "image/jpeg",
    });
  });

  it("devuelve null si la foto no existe", async () => {
    vi.spyOn(BlockBlobClient.prototype, "downloadToBuffer").mockRejectedValue(
      Object.assign(new Error("no existe"), { statusCode: 404 }),
    );
    vi.spyOn(BlockBlobClient.prototype, "getProperties").mockResolvedValue({} as never);

    expect(await new ImagenesAzure(configAzure).obtener("no-existe")).toBeNull();
  });

  it("propaga otros errores del servicio", async () => {
    vi.spyOn(BlockBlobClient.prototype, "downloadToBuffer").mockRejectedValue(new Error("sin red"));
    vi.spyOn(BlockBlobClient.prototype, "getProperties").mockResolvedValue({} as never);

    await expect(new ImagenesAzure(configAzure).obtener("x")).rejects.toThrow("sin red");
  });
});

describe("Configuración del entorno", () => {
  it("lee los valores del entorno y aplica los valores por defecto", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@h/db");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CORS_ORIGINS", "https://a.pe, https://b.pe,");
    vi.stubEnv("IMAGENES_DRIVER", "r2");
    vi.stubEnv("CACHE_CATALOGO_MS", "0");

    const { env } = await import("../../src/shared/config/env");

    expect(env.produccion).toBe(true);
    expect(env.corsRedLocal).toBe(false);
    expect(env.corsOrigins).toEqual(["https://a.pe", "https://b.pe"]);
    expect(env.imagenes.driver).toBe("r2");
    expect(env.cacheCatalogoMs).toBe(0);
  });

  it("acepta Azure como almacén de fotos y usa local ante un valor desconocido", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://u:p@h/db");
    vi.stubEnv("IMAGENES_DRIVER", "azure");
    const azure = (await import("../../src/shared/config/env")).env;
    expect(azure.imagenes.driver).toBe("azure");
    expect(azure.imagenes.azure.contenedor).toBe("fotos");

    vi.resetModules();
    vi.stubEnv("IMAGENES_DRIVER", "otro");
    expect((await import("../../src/shared/config/env")).env.imagenes.driver).toBe("local");
  });

  it("falla al iniciar si falta DATABASE_URL", async () => {
    vi.stubEnv("DATABASE_URL", "");

    await expect(import("../../src/shared/config/env")).rejects.toThrow("DATABASE_URL");
  });
});
