import { GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import type { AlmacenImagenes } from "../aplicacion/puertos";
import type { FormatoImagen } from "../dominio/imagen";
import type { TipoModelo } from "../dominio/modelo3d";

interface ConfiguracionR2 {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

/**
 * Adaptador para producción: Cloudflare R2 mediante su API compatible con S3.
 * El bucket es privado; las fotos se entregan solo a través de la API.
 */
export class ImagenesR2 implements AlmacenImagenes {
  private readonly cliente: S3Client;

  constructor(private readonly config: ConfiguracionR2) {
    this.cliente = new S3Client({
      region: "auto",
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    });
  }

  async guardar(clave: string, contenido: Buffer, tipo: FormatoImagen | TipoModelo) {
    await this.cliente.send(
      new PutObjectCommand({ Bucket: this.config.bucket, Key: clave, Body: contenido, ContentType: tipo }),
    );
  }

  async obtener(clave: string) {
    try {
      const respuesta = await this.cliente.send(
        new GetObjectCommand({ Bucket: this.config.bucket, Key: clave }),
      );
      const bytes = await respuesta.Body?.transformToByteArray();

      return bytes ? { contenido: Buffer.from(bytes), tipo: respuesta.ContentType ?? "image/jpeg" } : null;
    } catch (error) {
      if (error instanceof NoSuchKey) return null;
      throw error;
    }
  }
}
