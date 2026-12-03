import type { Metadata } from "next";
import Link from "next/link";
import { CORREO_CONTACTO, DocumentoLegal, type Seccion } from "@/modules/legal/DocumentoLegal";

export const metadata: Metadata = {
  title: "Política de Privacidad",
  description: "Cómo Glasé recopila, usa y protege los datos personales de los negocios y sus equipos.",
};

const correo = <a href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>;

const secciones: Seccion[] = [
  {
    id: "responsable",
    titulo: "Quién es el responsable",
    contenido: (
      <>
        <p>
          Glasé es un sistema de gestión en la nube para pastelerías y reposterías (catálogo, inventario, ventas,
          caja, equipo y reportes), desarrollado y operado desde Ayacucho, Perú. Para cualquier consulta sobre
          tus datos puedes escribirnos a {correo}.
        </p>
        <p>
          Esta política se rige por la <strong>Ley N.° 29733, Ley de Protección de Datos Personales</strong>, y su
          reglamento. Se aplica a quienes usan Glasé en <strong>glase.app</strong> y en su aplicación instalable (PWA).
        </p>
      </>
    ),
  },
  {
    id: "datos",
    titulo: "Qué datos recopilamos",
    contenido: (
      <>
        <p>Solo recopilamos lo necesario para que el sistema funcione:</p>
        <ul>
          <li>
            <strong>Datos de cuenta:</strong> nombre, correo electrónico, rol, sucursales asignadas y permisos. La
            contraseña se guarda cifrada con un algoritmo de un solo sentido (Argon2); nadie puede leerla.
          </li>
          <li>
            <strong>Datos del negocio:</strong> nombre del negocio, sucursales, productos, precios, fotos de
            productos, stock, lotes y fechas de vencimiento, ventas, métodos de pago, sesiones de caja y pagos de
            suscripción.
          </li>
          <li>
            <strong>Actividad dentro del sistema:</strong> quién registró cada venta, movimiento de inventario o
            apertura de caja y en qué momento, para que el negocio tenga trazabilidad.
          </li>
          <li>
            <strong>Datos técnicos:</strong> dirección IP, tipo de navegador y registros de errores, usados solo
            para seguridad y para mantener el servicio funcionando.
          </li>
        </ul>
        <p>
          Glasé <strong>no</strong> recopila datos de tarjetas bancarias ni información de los clientes finales del
          negocio, salvo lo que el propio negocio decida registrar en una venta.
        </p>
      </>
    ),
  },
  {
    id: "google",
    titulo: "Ingreso con Google",
    contenido: (
      <>
        <p>
          Si eliges «Continuar con Google», Google nos comparte tu <strong>correo electrónico</strong> y confirma que
          te pertenece. Lo usamos únicamente para comprobar que ese correo ya está registrado en Glasé e iniciar tu
          sesión. <strong>No</strong> creamos cuentas nuevas con él, no accedemos a tus contactos, archivos ni
          correos, y no guardamos tu contraseña de Google.
        </p>
        <p>
          El uso y la transferencia de la información recibida de las API de Google se ajustan a la{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
            Política de Datos del Usuario de los Servicios de API de Google
          </a>
          , incluidos los requisitos de uso limitado.
        </p>
      </>
    ),
  },
  {
    id: "uso",
    titulo: "Para qué usamos los datos",
    contenido: (
      <ul>
        <li>Darte acceso al sistema y mantener tu sesión iniciada de forma segura.</li>
        <li>Registrar y mostrar la información de tu negocio: ventas, inventario, caja y reportes.</li>
        <li>Aplicar los permisos que el administrador asigna a cada persona del equipo.</li>
        <li>Gestionar la suscripción del negocio y avisar sobre pagos o vencimientos.</li>
        <li>Proteger el servicio: limitar intentos de acceso fallidos y detectar usos indebidos.</li>
      </ul>
    ),
  },
  {
    id: "cookies",
    titulo: "Cookies y almacenamiento local",
    contenido: (
      <>
        <p>
          Usamos una única cookie técnica, <strong>glase_sid</strong>, que mantiene tu sesión iniciada. Es{" "}
          <em>HttpOnly</em> (ningún script puede leerla) y dura hasta un año o hasta que cierres sesión.
        </p>
        <p>
          En tu navegador también guardamos preferencias como la sucursal elegida, el correo recordado o si los
          sonidos están activos. <strong>No</strong> usamos cookies de publicidad ni de rastreo de terceros.
        </p>
      </>
    ),
  },
  {
    id: "terceros",
    titulo: "Con quién compartimos los datos",
    contenido: (
      <>
        <p>
          No vendemos ni alquilamos datos personales. Solo trabajamos con proveedores que nos ayudan a prestar el
          servicio, bajo sus propias obligaciones de seguridad:
        </p>
        <ul>
          <li>
            <strong>Microsoft Azure</strong>: alojamiento de la aplicación y de la base de datos.
          </li>
          <li>
            <strong>Cloudflare</strong>: almacenamiento de las fotos de productos y entrega del sitio.
          </li>
          <li>
            <strong>Google</strong>: solo si eliges ingresar con tu cuenta de Google.
          </li>
        </ul>
        <p>
          Estos proveedores pueden procesar datos fuera del Perú (flujo transfronterizo), siempre con medidas de
          protección adecuadas. También podríamos entregar información si una autoridad competente lo exige por ley.
        </p>
      </>
    ),
  },
  {
    id: "seguridad",
    titulo: "Cómo protegemos tus datos",
    contenido: (
      <ul>
        <li>Conexión cifrada (HTTPS) en todo el sitio.</li>
        <li>Contraseñas cifradas y bloqueo temporal tras varios intentos fallidos.</li>
        <li>Cada negocio solo ve su propia información; cada persona, solo lo que sus permisos le permiten.</li>
        <li>Copias de seguridad de la base de datos y acceso restringido a la infraestructura.</li>
      </ul>
    ),
  },
  {
    id: "conservacion",
    titulo: "Cuánto tiempo los conservamos",
    contenido: (
      <p>
        Conservamos los datos mientras el negocio tenga una cuenta en Glasé. Si el negocio deja el servicio y lo
        solicita, eliminamos su información en un plazo de 30 días, salvo los datos que debamos conservar por
        obligaciones legales o contables. Los registros técnicos se eliminan periódicamente.
      </p>
    ),
  },
  {
    id: "derechos",
    titulo: "Tus derechos",
    contenido: (
      <>
        <p>
          Puedes ejercer en cualquier momento tus derechos de <strong>acceso, rectificación, cancelación y
          oposición</strong> (derechos ARCO) escribiendo a {correo}. Te responderemos dentro de los plazos de ley.
        </p>
        <p>
          Si trabajas en un negocio que usa Glasé, también puedes pedir al administrador de tu negocio que corrija o
          desactive tu cuenta. Si consideras que no atendimos tu solicitud, puedes acudir a la{" "}
          <strong>Autoridad Nacional de Protección de Datos Personales</strong> del Ministerio de Justicia y Derechos
          Humanos.
        </p>
      </>
    ),
  },
  {
    id: "menores",
    titulo: "Menores de edad",
    contenido: (
      <p>
        Glasé es una herramienta de trabajo para negocios y no está dirigida a menores de 18 años. No recopilamos
        sus datos de forma intencional.
      </p>
    ),
  },
  {
    id: "cambios",
    titulo: "Cambios en esta política",
    contenido: (
      <p>
        Si cambiamos esta política, actualizaremos la fecha de arriba y, si el cambio es importante, lo avisaremos
        dentro del sistema. Revisa también nuestros <Link href="/terminos/">Términos y Condiciones</Link>.
      </p>
    ),
  },
];

export default function Pagina() {
  return (
    <DocumentoLegal
      titulo="Política de Privacidad"
      resumen={
        <p>
          En Glasé cuidamos la información de tu negocio y de tu equipo como si fuera nuestra. Aquí te explicamos,
          sin letra pequeña, qué datos usamos, para qué y cómo los protegemos.
        </p>
      }
      destacados={[
        { titulo: "Solo lo necesario", texto: "Recopilamos los datos justos para que el sistema funcione." },
        { titulo: "No vendemos datos", texto: "Tu información nunca se vende ni se usa para publicidad." },
        { titulo: "Tú decides", texto: "Puedes pedir ver, corregir o eliminar tus datos cuando quieras." },
      ]}
      secciones={secciones}
      otro={{ href: "/terminos/", texto: "Términos y Condiciones" }}
    />
  );
}
