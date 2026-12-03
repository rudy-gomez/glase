# Despliegue de Glasé en Azure

Procedimiento seguido para publicar Glasé en producción (Sprint 3). Cada paso indica **qué se hace**, **por qué** y el **comando** usado. Las contraseñas nunca se escriben aquí: se generan en la PC del responsable y se guardan en `.secretos/produccion.env`, que Git ignora.

## Arquitectura desplegada

```text
Usuario (navegador o celular)
        │ HTTPS · un solo sitio
        ▼
 glase-web (Container Apps · nginx) ── páginas de la interfaz
        │ /api/* y /health se reenvían por HTTPS
        ▼
 glase-api (Container Apps · Node.js) ── imágenes Docker en glaseacr (Container Registry)
        │ SQL con TLS, usuario limitado glase_app
        ▼
 glase-db (Azure Database for PostgreSQL, servidor flexible)
```

**Por qué un solo sitio:** la sesión usa una cookie `HttpOnly` con `SameSite=Lax`. Si la interfaz y la API estuvieran en dominios distintos, el navegador no enviaría la cookie y el inicio de sesión no funcionaría (Safari la bloquea siempre). nginx actúa como **proxy inverso**: el navegador solo habla con `glase-web` y este reenvía las llamadas a la API.

| Recurso | Servicio de Azure | Para qué sirve |
|---|---|---|
| `rg-glase` | Grupo de recursos | Agrupa todo el proyecto: se administra, se mide su costo y se elimina en conjunto. |
| `glase-db` | PostgreSQL servidor flexible (Burstable B1ms, 32 GB) | Base de datos con copias automáticas de 7 días y recuperación a un punto en el tiempo. |
| `glaseacr` | Container Registry (Basic) | Almacena las imágenes Docker de la API. |
| `glase-env` | Entorno de Container Apps | Red y registros compartidos por los contenedores. |
| `glase-web` | Container Apps (0.5 vCPU, 1 a 3 réplicas) | Sirve la interfaz (exportación estática de Next.js) y reenvía `/api` a la API. |
| `glase-api` | Container Apps (0.5 vCPU, 1 a 5 réplicas) | Ejecuta la API: mínimo 1 réplica (disponibilidad), máximo 5 (escala con la carga). |

**Región:** Chile Central. La suscripción Azure for Students solo permite cinco regiones; Chile Central es la más cercana a Perú y ofrece Container Apps y PostgreSQL.

## Requisitos

- Cuenta de Azure for Students activa.
- Azure CLI (`winget install -e --id Microsoft.AzureCLI`) y Docker Desktop.
- Verificación en dos pasos activada en la cuenta de Microsoft (Azure la exige para usar la CLI).

## Paso 1 · Iniciar sesión

```bash
az login --tenant 0bdf4ef6-bab2-4eae-a8f2-0dac6698fb5b
```

Abre el navegador para iniciar sesión y deja seleccionada la suscripción *Azure for Students*.

## Paso 2 · Grupo de recursos

```bash
az group create --name rg-glase --location chilecentral
```

## Paso 3 · Habilitar los servicios

Una suscripción nueva debe registrar cada tipo de servicio antes de usarlo (una sola vez).

```bash
az provider register --namespace Microsoft.DBforPostgreSQL --wait
az provider register --namespace Microsoft.App --wait
az provider register --namespace Microsoft.OperationalInsights --wait
az provider register --namespace Microsoft.ContainerRegistry --wait
az provider register --namespace Microsoft.Web --wait
```

## Paso 4 · Base de datos

```bash
az postgres flexible-server create --resource-group rg-glase --name glase-db \
  --location chilecentral --tier Burstable --sku-name Standard_B1ms --storage-size 32 \
  --version 17 --admin-user glaseadmin --admin-password <contraseña-admin> \
  --public-access 0.0.0.0 --backup-retention 7

az postgres flexible-server db create -g rg-glase --server-name glase-db --name glase
```

`--public-access 0.0.0.0` solo permite conexiones desde servicios de Azure. Para aplicar migraciones desde la PC se abre temporalmente la IP del responsable y luego se elimina la regla:

```bash
az postgres flexible-server firewall-rule create -g rg-glase --server-name glase-db \
  --name pc-temporal --start-ip-address <ip> --end-ip-address <ip>
```

## Paso 5 · Migraciones y usuario limitado

Las tablas se crean con el usuario administrador; la API usa otro usuario que solo lee y escribe datos.

```bash
cd backend
DATABASE_URL="postgresql://glaseadmin:<contraseña-admin>@glase-db.postgres.database.azure.com:5432/glase?sslmode=require" \
  npx prisma migrate deploy
```

```sql
CREATE ROLE glase_app LOGIN PASSWORD '<contraseña-app>';
GRANT CONNECT ON DATABASE glase TO glase_app;
GRANT USAGE ON SCHEMA public TO glase_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO glase_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO glase_app;
ALTER DEFAULT PRIVILEGES FOR ROLE glaseadmin IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO glase_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
```

**Por qué:** si la contraseña de la API se filtrara, no permitiría borrar ni alterar tablas (mínimo privilegio).

## Paso 6 · Registro de imágenes e imagen de la API

```bash
az acr create -g rg-glase -n glaseacr --sku Basic -l chilecentral --admin-enabled true

cd backend
npm run contratos                       # copia los contratos OpenAPI que la imagen publica en /api/docs
docker build -t glaseacr.azurecr.io/glase-api:<commit> .
az acr login -n glaseacr
docker push glaseacr.azurecr.io/glase-api:<commit>
```

La imagen se etiqueta con el commit: cada versión desplegada se puede rastrear hasta su código. (En Chile Central no está disponible la compilación en la nube de ACR, por eso se construye con Docker.)

## Paso 7 · Entorno y aplicación de la API

```bash
az containerapp env create -g rg-glase -n glase-env -l chilecentral

az containerapp create -g rg-glase -n glase-api --environment glase-env \
  --image glaseacr.azurecr.io/glase-api:<commit> \
  --registry-server glaseacr.azurecr.io --registry-username glaseacr --registry-password <clave-acr> \
  --target-port 4000 --ingress external --cpu 0.5 --memory 1.0Gi \
  --min-replicas 1 --max-replicas 3

az containerapp secret set -g rg-glase -n glase-api \
  --secrets "database-url=postgresql://glase_app:<contraseña-app>@glase-db.postgres.database.azure.com:5432/glase?sslmode=require"

az containerapp update -g rg-glase -n glase-api --set-env-vars \
  NODE_ENV=production PORT=4000 DATABASE_URL=secretref:database-url \
  CORS_ORIGINS=<origen-de-la-interfaz> IMAGENES_DRIVER=local
```

- La cadena de conexión se guarda como **secreto** de Container Apps: no aparece en el código ni en la imagen.
- `NODE_ENV=production` activa la cookie de sesión `Secure`.

## Paso 8 · Verificación

```bash
curl https://<fqdn-de-glase-api>/health
# {"estado":"ok","baseDeDatos":"ok", ...}
```

`/api/docs` muestra la documentación Swagger de la API publicada.

## Paso 9 · Interfaz

La imagen de la interfaz compila Next.js con `NEXT_PUBLIC_API_URL=/` (llamadas relativas al mismo sitio) y la sirve con nginx ([frontend/Dockerfile](../frontend/Dockerfile), [frontend/nginx/default.conf.template](../frontend/nginx/default.conf.template)).

```bash
cd frontend
docker build -t glaseacr.azurecr.io/glase-web:<commit> .
docker push glaseacr.azurecr.io/glase-web:<commit>

az containerapp create -g rg-glase -n glase-web --environment glase-env   --image glaseacr.azurecr.io/glase-web:<commit>   --registry-server glaseacr.azurecr.io --registry-username glaseacr --registry-password <clave-acr>   --target-port 80 --ingress external --cpu 0.25 --memory 0.5Gi --min-replicas 1 --max-replicas 2   --env-vars API_HOST=<fqdn-de-glase-api>

# La API acepta solicitudes que modifican datos solo desde el origen de la interfaz.
az containerapp update -g rg-glase -n glase-api --set-env-vars CORS_ORIGINS=https://<fqdn-de-glase-web>
```

Verificación: `https://<fqdn-de-glase-web>/health` responde a través del proxy y `/api/docs` muestra Swagger.

## Paso 10 · Despliegue continuo con GitHub Actions

Después de la primera publicación manual (pasos 1 a 9), **ningún despliegue se hace a mano**. El archivo [.github/workflows/ci.yml](../.github/workflows/ci.yml) lo automatiza:

```text
push a develop o PR a main ─► Backend: tipos + 198 pruebas + cobertura (mín. 90 %)
                            ─► Interfaz: compilación
                            ─► Imágenes Docker: construir API e interfaz + validar nginx (nginx -t)

merge a main (producción)   ─► todo lo anterior y además:
                               1. Publicar las imágenes en glaseacr con la etiqueta del commit
                               2. Abrir el firewall de la base solo para la IP del servidor de GitHub
                               3. prisma migrate deploy (usuario administrador)
                               4. Cerrar el firewall (siempre, aunque algo falle)
                               5. az containerapp update de glase-api y glase-web (nueva revisión)
                               6. Verificar /health en la URL pública (hasta 20 intentos)
```

**Flujo de ramas:** se trabaja en `develop`. A `main` solo se llega con un *pull request* cuyas comprobaciones estén en verde; al fusionarlo se despliega solo. Si algo falla, producción sigue con la versión anterior.

**Secretos del repositorio** (GitHub → *Settings* → *Secrets and variables* → *Actions*):

| Secreto | Contenido | Cómo se crea |
|---|---|---|
| `AZURE_CREDENTIALS` | Entidad de servicio con permiso **solo** sobre `rg-glase` | `az ad sp create-for-rbac --name github-glase --role contributor --scopes /subscriptions/<id>/resourceGroups/rg-glase --sdk-auth` |
| `DATABASE_URL_ADMIN` | Cadena de conexión del administrador de la base | Usuario y contraseña del paso 4 |

**Volver a una versión anterior:** cada imagen lleva el commit como etiqueta, así que basta con:

```powershell
az containerapp update -g rg-glase -n glase-api --image glaseacr.azurecr.io/glase-api:<commit-anterior>
```

## Paso 11 · Ajustes para 2 000 usuarios

Resultado de las pruebas de carga ([evidencias](evidencias/README.md#ac01-y-ac03--rendimiento-y-escalabilidad-k6)):

- **nginx** ([frontend/nginx](../frontend/nginx)): `worker_connections 8192` y un `upstream` con `keepalive 128`, para reutilizar las conexiones HTTPS hacia la API en vez de abrir una por solicitud. La dirección de la API llega por la variable `API_HOST`.
- **Escalado:** interfaz de 1 a 3 réplicas y API de 1 a 5, por número de solicitudes simultáneas:

  ```powershell
  az containerapp update -g rg-glase -n glase-web --cpu 0.5 --memory 1Gi --min-replicas 1 --max-replicas 3
  az containerapp update -g rg-glase -n glase-api --min-replicas 1 --max-replicas 5
  ```

- **Caché del catálogo** en la API (30 s, variable `CACHE_CATALOGO_MS`): ver [base de datos y caché](base-de-datos-y-cache.md).

## Paso 12 · Fotos de productos en Azure Blob Storage

Las réplicas de la API no comparten disco y el disco de un contenedor se borra en cada despliegue, así que las fotos se guardan en **Azure Blob Storage**. El entorno de Container Apps es de tipo *express* y no admite montar Azure Files, por eso se usa Blob con su propio adaptador (`ImagenesAzure`, patrón Adapter); el caso de uso `SubirFoto` no cambia.

```bash
az storage account create -n glasefotos -g rg-glase -l chilecentral --sku Standard_LRS \
  --kind StorageV2 --min-tls-version TLS1_2 --allow-blob-public-access false
az storage container create --name fotos --connection-string "<cadena>" --public-access off

az containerapp secret set -n glase-api -g rg-glase --secrets "fotos-conexion=<cadena>"
az containerapp update -n glase-api -g rg-glase --set-env-vars \
  IMAGENES_DRIVER=azure AZURE_STORAGE_CONTAINER=fotos \
  AZURE_STORAGE_CONNECTION_STRING=secretref:fotos-conexion
```

**Por qué:** el contenedor es privado y la cadena de conexión vive como secreto de la Container App; las fotos solo se entregan a través de la API, con la sesión del negocio dueño. Costo: centavos al mes.

## Monitoreo

UptimeRobot consulta `https://<glase-web>/health` cada 5 minutos y envía un correo si el sistema o la base de datos dejan de responder. Los registros de cada contenedor se ven en Azure con:

```powershell
az containerapp logs show -g rg-glase -n glase-api --tail 50
```

## Incidencias y soluciones

| Incidencia | Causa | Solución |
|---|---|---|
| `az login` rechazado | Azure exige verificación en dos pasos. | Activar la verificación en dos pasos en la cuenta de Microsoft. |
| `MissingSubscriptionRegistration` | Servicio no registrado en una suscripción nueva. | Paso 3. |
| `az acr build` no disponible en Chile Central | ACR Tasks no existe en esa región. | Construir con Docker y publicar con `docker push`. |
| La API inició sin `DATABASE_URL` | Un `&` en la cadena de conexión cortó el comando en PowerShell. | Guardar la cadena sin `&` con `az containerapp secret set` y volver a asignar las variables. |
| nginx no arrancaba: `host not found in upstream` | nginx resuelve el nombre de la API al iniciar. | Resolver en cada petición (`resolver` + variable `$api`). |
| `/api` respondía 404 con la API en modo interno | Desde el proxy, el nombre de la API llegaba al balanceador público. | API con acceso externo por HTTPS; sigue protegida por sesión, permisos y verificación de origen. |

## Recuperación ante desastres (PITR)

Azure guarda copias automáticas de `glase-db` y permite **restaurar la base a cualquier minuto** de los últimos 7 días en un **servidor nuevo**. El servidor original no se modifica.

1. Elegir el instante en UTC, antes del error (por ejemplo, borrado accidental a las 15:10 → restaurar a las 15:05).
2. Restaurar en un servidor nuevo:

   ```powershell
   az postgres flexible-server restore --resource-group rg-glase --name glase-db-restaurada --source-server glase-db --restore-time 2026-11-30T15:05:00Z
   ```

3. Comprobar los datos conectándose al servidor nuevo (`psql` o Azure Data Studio).
4. Apuntar la API al servidor nuevo: actualizar el secreto `database-url` de `glase-api` con `az containerapp secret set` y crear una revisión nueva.
5. Cuando todo funcione, eliminar el servidor dañado.

**Metas:** RPO ≤ 15 min (se pierde como máximo lo ocurrido después del instante elegido) y RTO ≤ 4 h (restauración, comprobación y cambio de la API).


## Costo

Se cubre con el crédito de Azure for Students (sin tarjeta; al agotarse, los servicios se detienen y no hay cobro). Estimado mensual: PostgreSQL B1ms ≈ US$16, Container Registry Basic ≈ US$5, Container Apps (API e interfaz) ≈ US$3–6 según la cuota gratuita mensual.
