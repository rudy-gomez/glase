import type { Metadata } from "next";
import Link from "next/link";
import { CORREO_CONTACTO, DocumentoLegal, type Seccion } from "@/modules/legal/DocumentoLegal";

export const metadata: Metadata = {
  title: "Términos y Condiciones",
  description: "Condiciones de uso del servicio Glasé para pastelerías y reposterías.",
};

const correo = <a href={`mailto:${CORREO_CONTACTO}`}>{CORREO_CONTACTO}</a>;

const secciones: Seccion[] = [
  {
    id: "aceptacion",
    titulo: "Aceptación",
    contenido: (
      <p>
        Estos términos regulan el uso de Glasé, disponible en <strong>glase.app</strong> y en su aplicación
        instalable. Al crear una cuenta, ingresar o usar el sistema aceptas estos términos y nuestra{" "}
        <Link href="/privacidad/">Política de Privacidad</Link>. Si usas Glasé en nombre de un negocio, declaras
        tener autorización para aceptarlos en su nombre.
      </p>
    ),
  },
  {
    id: "servicio",
    titulo: "El servicio",
    contenido: (
      <>
        <p>
          Glasé es un software en la nube (SaaS) para pastelerías y reposterías que permite gestionar el catálogo de
          productos, el inventario por lotes y vencimientos, las ventas, la caja, el equipo, las sucursales y los
          reportes.
        </p>
        <p>
          Los comprobantes que emite Glasé son <strong>documentos internos</strong> de control y no reemplazan a los
          comprobantes de pago electrónicos exigidos por la SUNAT. Cada negocio es responsable de cumplir sus
          obligaciones tributarias.
        </p>
      </>
    ),
  },
  {
    id: "cuentas",
    titulo: "Cuentas y accesos",
    contenido: (
      <ul>
        <li>
          El <strong>administrador</strong> del negocio crea las cuentas de su equipo, les asigna sucursales y
          permisos, y puede desactivarlas en cualquier momento.
        </li>
        <li>
          Cada persona es responsable de mantener en reserva su contraseña y de cerrar sesión en equipos
          compartidos. La sesión permanece iniciada hasta un año o hasta que se cierre manualmente.
        </li>
        <li>
          Se puede ingresar con Google solo si el correo ya fue registrado por el negocio; Glasé no crea cuentas
          automáticamente.
        </li>
        <li>Debes avisarnos de inmediato si sospechas que alguien usó tu cuenta sin autorización.</li>
      </ul>
    ),
  },
  {
    id: "planes",
    titulo: "Planes, pagos y suspensión",
    contenido: (
      <>
        <p>
          El negocio contrata un <strong>plan mensual</strong> que define su precio y la cantidad de sucursales y
          usuarios permitidos. Los precios se muestran en soles (S/) e incluyen los impuestos que correspondan.
        </p>
        <ul>
          <li>El pago se realiza por adelantado por cada periodo.</li>
          <li>
            Si un pago vence y no se regulariza, el acceso del negocio puede <strong>suspenderse</strong> hasta que
            se ponga al día. La información no se elimina por la suspensión.
          </li>
          <li>
            Los pagos realizados no son reembolsables, salvo error de cobro atribuible a Glasé o lo que disponga la
            ley.
          </li>
          <li>Podemos cambiar los precios avisando con al menos 30 días de anticipación.</li>
        </ul>
      </>
    ),
  },
  {
    id: "uso",
    titulo: "Uso aceptable",
    contenido: (
      <>
        <p>Al usar Glasé te comprometes a no:</p>
        <ul>
          <li>Registrar información falsa, ilegal o que vulnere derechos de terceros.</li>
          <li>Intentar acceder a datos de otros negocios o eludir las medidas de seguridad.</li>
          <li>Copiar, revender o realizar ingeniería inversa del sistema.</li>
          <li>Sobrecargar el servicio de forma automatizada o interferir con su funcionamiento.</li>
        </ul>
        <p>Podemos suspender las cuentas que incumplan estas reglas.</p>
      </>
    ),
  },
  {
    id: "datos",
    titulo: "Tus datos",
    contenido: (
      <p>
        La información que el negocio registra en Glasé (productos, ventas, inventario, fotos y equipo){" "}
        <strong>le pertenece al negocio</strong>. Glasé la trata solo para prestar el servicio, conforme a la{" "}
        <Link href="/privacidad/">Política de Privacidad</Link>. El negocio puede solicitar una copia de su
        información o su eliminación al dejar el servicio.
      </p>
    ),
  },
  {
    id: "propiedad",
    titulo: "Propiedad intelectual",
    contenido: (
      <p>
        El nombre Glasé, su logotipo, diseño y software son propiedad de sus titulares y están protegidos por las
        normas de propiedad intelectual. El plan contratado te da una licencia de uso personal, no exclusiva e
        intransferible mientras tu cuenta esté vigente.
      </p>
    ),
  },
  {
    id: "disponibilidad",
    titulo: "Disponibilidad y responsabilidad",
    contenido: (
      <>
        <p>
          Trabajamos para que Glasé esté disponible todo el tiempo, pero pueden ocurrir interrupciones por
          mantenimiento, fallas de proveedores o causas de fuerza mayor. Avisaremos con anticipación los
          mantenimientos programados siempre que sea posible.
        </p>
        <p>
          En la medida permitida por la ley, Glasé no responde por pérdidas indirectas, lucro cesante ni por
          decisiones tomadas a partir de la información registrada por el propio negocio. La responsabilidad total de
          Glasé se limita al monto pagado por el negocio en los últimos tres meses.
        </p>
      </>
    ),
  },
  {
    id: "terminacion",
    titulo: "Terminación",
    contenido: (
      <p>
        Puedes dejar de usar Glasé cuando quieras solicitándolo a {correo}. También podemos terminar el servicio si
        se incumplen estos términos, avisando previamente salvo casos graves. Tras la terminación, el negocio podrá
        pedir una copia de su información durante los 30 días siguientes.
      </p>
    ),
  },
  {
    id: "cambios",
    titulo: "Cambios en los términos",
    contenido: (
      <p>
        Podemos actualizar estos términos para reflejar mejoras del servicio o cambios legales. Publicaremos la
        nueva versión en esta página con su fecha y, si el cambio es importante, lo avisaremos dentro del sistema.
        Seguir usando Glasé después del aviso implica aceptar los cambios.
      </p>
    ),
  },
  {
    id: "ley",
    titulo: "Ley aplicable y contacto",
    contenido: (
      <p>
        Estos términos se rigen por las leyes de la República del Perú. Cualquier controversia se intentará resolver
        primero de forma directa y amistosa; de no lograrlo, se someterá a los jueces y tribunales de Ayacucho.
        Para consultas o reclamos escríbenos a {correo}.
      </p>
    ),
  },
];

export default function Pagina() {
  return (
    <DocumentoLegal
      titulo="Términos y Condiciones"
      resumen={
        <p>
          Estas son las reglas para usar Glasé de forma justa y segura. Las escribimos en lenguaje claro para que
          sepas qué puedes esperar de nosotros y qué esperamos de ti.
        </p>
      }
      destacados={[
        { titulo: "Tus datos son tuyos", texto: "La información de tu negocio te pertenece y puedes llevártela." },
        { titulo: "Plan mensual", texto: "Pagas por adelantado según tu plan; sin contratos de permanencia." },
        { titulo: "Uso responsable", texto: "Cada persona cuida su acceso y usa el sistema de buena fe." },
      ]}
      secciones={secciones}
      otro={{ href: "/privacidad/", texto: "Política de Privacidad" }}
    />
  );
}
