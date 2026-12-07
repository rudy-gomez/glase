import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import type { AccionPedido, EstadoPedido, EstadoVisible } from "../dominio/pedido";
import type { SitioTienda } from "../dominio/sitio";

export type FormatoImagen = "image/jpeg" | "image/png" | "image/webp";
export type ImagenTienda = "logo" | "portada";

export interface DatosTienda {
  slug: string;
  descripcion: string | null;
  colorMarca: string;
  whatsapp: string | null;
  direccion: string | null;
  horario: string | null;
  instagram: string | null;
  publicada: boolean;
  /** Si no se envía, se conserva la personalización guardada. */
  sitio?: SitioTienda;
}

export interface Tienda extends DatosTienda {
  sitio: SitioTienda;
  negocioId: string;
  nombre: string;
  tieneLogo: boolean;
  tienePortada: boolean;
  actualizadaEn: string;
}

/** Tienda vista desde su enlace público, con lo necesario para decidir si se muestra. */
export interface TiendaPublica extends Tienda {
  habilitada: boolean;
  negocioActivo: boolean;
}

export interface TiendaRepository {
  habilitada(negocioId: string): Promise<boolean>;
  nombreNegocio(negocioId: string): Promise<string>;
  buscar(negocioId: string): Promise<Tienda | null>;
  buscarPorSlug(slug: string): Promise<TiendaPublica | null>;
  publicaDeNegocio(negocioId: string): Promise<TiendaPublica | null>;
  slugEnUso(slug: string, exceptoNegocioId: string): Promise<boolean>;
  guardar(negocioId: string, datos: DatosTienda): Promise<Tienda>;
  guardarImagen(negocioId: string, imagen: ImagenTienda, clave: string): Promise<Tienda>;
  claveImagen(negocioId: string, imagen: ImagenTienda): Promise<string | null>;
}

export interface Mesa {
  id: string;
  sucursalId: string;
  sucursal: string;
  nombre: string;
  codigo: string;
  activa: boolean;
}

export interface MesaRepository {
  listar(negocioId: string, sucursalIds?: string[]): Promise<Mesa[]>;
  buscar(negocioId: string, id: string): Promise<Mesa | null>;
  buscarPorCodigo(codigo: string): Promise<(Mesa & { negocioId: string }) | null>;
  nombreEnUso(sucursalId: string, nombre: string, exceptoId?: string): Promise<boolean>;
  crear(negocioId: string, datos: { sucursalId: string; nombre: string; codigo: string }): Promise<Mesa>;
  actualizar(
    negocioId: string,
    id: string,
    cambios: { nombre?: string; activa?: boolean; codigo?: string },
  ): Promise<Mesa>;
}

export interface Pase {
  id: string;
  expiraEn: Date;
  mesa: Mesa & { negocioId: string };
}

export interface PaseRepository {
  crear(mesaId: string, tokenHash: string, expiraEn: Date): Promise<void>;
  buscarVigente(tokenHash: string, ahora: Date): Promise<Pase | null>;
  /** Borra los pases vencidos hace tiempo; los pedidos conservan su mesa. */
  limpiar(antesDe: Date): Promise<void>;
}

export interface LineaPedido {
  productoId: string;
  nombre: string;
  precio: number;
  cantidad: number;
}

export interface Pedido {
  id: string;
  mesa: { id: string; nombre: string };
  sucursalId: string;
  estado: EstadoVisible;
  nota: string | null;
  total: number;
  creadoEn: string;
  venceEn: string;
  lineas: LineaPedido[];
}

export interface NuevoPedido {
  negocioId: string;
  sucursalId: string;
  mesaId: string;
  paseId: string;
  nota: string | null;
  total: number;
  venceEn: Date;
  lineas: LineaPedido[];
}

export interface PedidoRepository {
  pendientesDePase(paseId: string, ahora: Date): Promise<number>;
  pendientesDeMesa(mesaId: string, ahora: Date): Promise<number>;
  crear(datos: NuevoPedido): Promise<Pedido>;
  ultimoDePase(paseId: string, ahora: Date): Promise<Pedido | null>;
  pendientes(negocioId: string, sucursalIds: string[] | undefined, ahora: Date): Promise<Pedido[]>;
  /** Pendientes vigentes y aceptados sin cobrar: lo que se ve en la pantalla Pedidos. */
  activos(negocioId: string, sucursalIds: string[] | undefined, ahora: Date): Promise<Pedido[]>;
  buscar(negocioId: string, id: string, ahora: Date): Promise<Pedido | null>;
  /** Cambia el estado solo si sigue en uno de origen (y vigente, si es pendiente): dos personas no lo mueven a la vez. */
  cambiar(
    negocioId: string,
    id: string,
    accion: AccionPedido,
    usuarioId: string,
    ahora: Date,
  ): Promise<boolean>;
  /** Pedidos aceptados sin cobrar de la mesa. */
  cuentaDeMesa(negocioId: string, mesaId: string): Promise<(Pedido & { estado: EstadoPedido })[]>;
  /** Marca como cobrados solo los que siguen en la cuenta; devuelve cuántos marcó. */
  marcarCobrados(negocioId: string, ids: string[], ahora: Date): Promise<number>;
  /** Deshace el marcado si la venta no se pudo registrar. */
  devolverACuenta(negocioId: string, estados: { id: string; estado: EstadoPedido }[]): Promise<void>;
  asociarVenta(negocioId: string, ids: string[], ventaId: string): Promise<void>;
}

/** Caja y Ventas, vistas desde la tienda para cobrar la cuenta de una mesa. */
export interface CobroTienda {
  sucursalDeCajaAbierta(actor: ActorDeNegocio): Promise<string | null>;
  registrarVenta(
    actor: ActorDeNegocio,
    datos: {
      claveIdempotencia: string;
      lineas: { productoId: string; cantidad: number }[];
      pagos: { metodo: MetodoPagoTienda; importe: number }[];
    },
  ): Promise<{ id: string; numero: number; total: number; vuelto: number }>;
}

export type MetodoPagoTienda = "EFECTIVO" | "TARJETA" | "YAPE" | "PLIN" | "TRANSFERENCIA" | "OTRO";

export interface ProductoCarta {
  id: string;
  nombre: string;
  descripcion: string | null;
  categoria: { id: string; nombre: string };
  precio: number;
  unidad: string;
  unidadNombre: string | null;
  tieneFoto: boolean;
  /** Referencias de las fotos extra (galería), en orden. */
  galeria: string[];
  tieneModelo: boolean;
}

/** Lectura del catálogo y del stock para la carta pública. */
export interface CartaConsulta {
  productos(negocioId: string): Promise<ProductoCarta[]>;
  /** Unidades vendibles (sin vencidas) en la tienda de la sucursal. */
  disponibles(negocioId: string, sucursalId: string): Promise<Record<string, number>>;
  /** Clave del archivo de un producto activo del negocio. */
  claveArchivo(negocioId: string, productoId: string, tipo: "foto" | "modelo"): Promise<string | null>;
  /** Clave de una foto de la galería de un producto activo del negocio. */
  claveDeGaleria(negocioId: string, productoId: string, referencia: string): Promise<string | null>;
}

/** Contratos de otros módulos que usa la tienda. */
export interface SucursalesTienda {
  sucursalesActivas(negocioId: string): Promise<{ id: string; nombre: string }[]>;
}

export interface AtencionTienda {
  /** La atención está abierta si alguna caja de la sucursal tiene sesión abierta. */
  cajaAbiertaEn(negocioId: string, sucursalId: string): Promise<boolean>;
}

export interface AlmacenTienda {
  guardar(clave: string, contenido: Buffer, tipo: FormatoImagen): Promise<void>;
  obtener(clave: string): Promise<{ contenido: Buffer; tipo: string } | null>;
}
