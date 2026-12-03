/**
 * Puente de glase.app hacia Azure Container Apps.
 *
 * El entorno Express de Azure no admite dominios propios, así que este Worker
 * de Cloudflare recibe las visitas a glase.app y las reenvía a glase-web.
 * Solo se ejecuta cuando alguien entra; no queda corriendo.
 *
 * Se pega en: Cloudflare → Workers & Pages → glase-dominio → Edit code.
 */
const DOMINIO = "glase.app";
const ORIGEN = "glase-web.yellowbeach-f5becf0a.chilecentral.azurecontainerapps.io";

export default {
  async fetch(request) {
    const url = new URL(request.url);

    // www.glase.app → glase.app (una sola dirección oficial).
    if (url.hostname !== DOMINIO) {
      url.hostname = DOMINIO;
      return Response.redirect(url.toString(), 301);
    }

    url.hostname = ORIGEN;
    const respuesta = await fetch(new Request(url, request), { redirect: "manual" });

    // Si Azure redirige (por ejemplo /privacidad → /privacidad/), se mantiene glase.app.
    const destino = respuesta.headers.get("location");
    if (!destino || !destino.includes(ORIGEN)) return respuesta;

    const copia = new Response(respuesta.body, respuesta);
    copia.headers.set("location", destino.replace(/^https?:\/\/[^/]+/, `https://${DOMINIO}`));
    return copia;
  },
};
