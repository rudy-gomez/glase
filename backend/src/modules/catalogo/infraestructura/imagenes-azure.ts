import { BlobServiceClient, type ContainerClient } from "@azure/storage-blob";
import type { AlmacenImagenes } from "../aplicacion/puertos";
import type { FormatoImagen } from "../dominio/imagen";
import type { TipoModelo } from "../dominio/modelo3d";

interface ConfiguracionAzure {
  cadenaConexion: string;
  contenedor: string;
}

/**
 * Adaptador para producción en Azure: fotos en Azure Blob Storage.
 * Todas las réplicas de la API comparten el mismo contenedor y las fotos
 * sobreviven a cada despliegue. El contenedor es privado; las fotos se
 * entregan solo a través de la API.
 */
export class ImagenesAzure implements AlmacenImagenes {
  private readonly contenedor: ContainerClient;

  constructor(config: ConfiguracionAzure) {
    this.contenedor = BlobServiceClient.fromConnectionString(config.cadenaConexion).getContainerClient(
      config.contenedor,
    );
  }

  async guardar(clave: string, contenido: Buffer, tipo: FormatoImagen | TipoModelo) {
    await this.contenedor
      .getBlockBlobClient(clave)
      .uploadData(contenido, { blobHTTPHeaders: { blobContentType: tipo } });
  }

  async obtener(clave: string) {
    try {
      const blob = this.contenedor.getBlockBlobClient(clave);
      const [contenido, propiedades] = await Promise.all([blob.downloadToBuffer(), blob.getProperties()]);

      return { contenido, tipo: propiedades.contentType ?? "image/jpeg" };
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode === 404) return null;
      throw error;
    }
  }
}
