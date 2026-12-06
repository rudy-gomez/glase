import { conflicto, ErrorDominio, noEncontrado, reglaIncumplida } from "../../../shared/dominio/errores";

export const moduloNoHabilitado = () =>
  new ErrorDominio(
    "SIN_PERMISO",
    "MODULO_NO_HABILITADO",
    "La tienda virtual no está incluida en tu plan. Escríbenos para activarla.",
  );

export const tiendaNoEncontrada = () =>
  noEncontrado("TIENDA_NO_ENCONTRADA", "Esta tienda no existe o no está publicada.");

export const enlaceInvalido = () =>
  reglaIncumplida(
    "ENLACE_INVALIDO",
    "El enlace usa de 3 a 40 letras minúsculas, números o guiones, y no puede ser una palabra reservada.",
  );

export const enlaceEnUso = () =>
  conflicto("ENLACE_EN_USO", "Ese enlace ya lo usa otra tienda. Prueba con otro.");

export const imagenNoEncontrada = () => noEncontrado("IMAGEN_NO_ENCONTRADA", "La imagen no existe.");

export const mesaNoEncontrada = () => noEncontrado("MESA_NO_ENCONTRADA", "No se encontró la mesa.");

export const mesaDuplicada = () =>
  conflicto("MESA_DUPLICADA", "Ya existe una mesa con ese nombre en la sucursal.");

export const sucursalNoValida = () =>
  noEncontrado("SUCURSAL_NO_ENCONTRADA", "No se encontró la sucursal o está inactiva.");

export const paseVencido = () =>
  new ErrorDominio("SIN_PERMISO", "PASE_VENCIDO", "Para pedir, escanea el código QR de tu mesa.");

export const atencionCerrada = () =>
  reglaIncumplida("ATENCION_CERRADA", "En este momento no se reciben pedidos. Consulta en el mostrador.");

export const pedidoEnCurso = () =>
  conflicto("PEDIDO_EN_CURSO", "Ya enviaste un pedido. Espera a que lo atiendan para hacer otro.");

export const mesaConPedidos = () =>
  conflicto("MESA_CON_PEDIDOS", "Esta mesa ya tiene pedidos por atender. Espera un momento, por favor.");

export const productoNoDisponible = (nombre?: string) =>
  reglaIncumplida(
    "PRODUCTO_NO_DISPONIBLE",
    nombre
      ? `${nombre} ya no está disponible en la cantidad pedida.`
      : "Uno de los productos ya no está disponible.",
  );

export const pedidoNoEncontrado = () => noEncontrado("PEDIDO_NO_ENCONTRADO", "No se encontró el pedido.");

export const pedidoYaCerrado = () =>
  conflicto("PEDIDO_CERRADO", "Este pedido ya cambió de estado, se descartó o venció. Actualiza la lista.");

export const mesaSinCuenta = () =>
  reglaIncumplida("MESA_SIN_CUENTA", "Esta mesa no tiene pedidos aceptados por cobrar.");

export const cuentaCambio = () =>
  conflicto("CUENTA_CAMBIO", "La cuenta de la mesa cambió mientras cobrabas. Revísala y vuelve a cobrar.");

export const cajaSinAbrir = () => reglaIncumplida("SESION_NO_ABIERTA", "Abre tu caja para cobrar.");

export const cajaDeOtraSucursal = (sucursal: string) =>
  reglaIncumplida(
    "CAJA_DE_OTRA_SUCURSAL",
    `Tu caja abierta es de otra sucursal. Para cobrar esta mesa, abre una caja en ${sucursal}.`,
  );
