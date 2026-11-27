# Despliegue de Glasé en Azure

Procedimiento seguido para publicar Glasé en producción (Sprint 3). Cada paso indica **qué se hace**, **por qué** y el **comando** usado. Las contraseñas nunca se escriben aquí: se generan en la PC del responsable y se guardan en `.secretos/produccion.env`, que Git ignora.

## Arquitectura desplegada

```text
Usuario (navegador o celular)
        │ HTTPS
        ▼
 glase-api (Azure Container Apps) ──── imagen Docker en glaseacr (Azure Container Registry)
        │ SQL con TLS, usuario limitado glase_app
        ▼
 glase-db (Azure Database for PostgreSQL, servidor flexible)
```

| Recurso | Servicio de Azure | Para qué sirve |
|---|---|---|
| `rg-glase` | Grupo de recursos | Agrupa todo el proyecto: se administra, se mide su costo y se elimina en conjunto. |
| `glase-db` | PostgreSQL servidor flexible (Burstable B1ms, 32 GB) | Base de datos con copias automáticas de 7 días y recuperación a un punto en el tiempo. |
| `glaseacr` | Container Registry (Basic) | Almacena las imágenes Docker de la API. |
| `glase-env` | Entorno de Container Apps | Red y registros compartidos por los contenedores. |
| `glase-api` | Container Apps | Ejecuta la API: mínimo 1 réplica (disponibilidad), máximo 3 (escala con la carga). |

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

## Incidencias y soluciones

| Incidencia | Causa | Solución |
|---|---|---|
| `az login` rechazado | Azure exige verificación en dos pasos. | Activar la verificación en dos pasos en la cuenta de Microsoft. |
| `MissingSubscriptionRegistration` | Servicio no registrado en una suscripción nueva. | Paso 3. |
| `az acr build` no disponible en Chile Central | ACR Tasks no existe en esa región. | Construir con Docker y publicar con `docker push`. |
| La API inició sin `DATABASE_URL` | Un `&` en la cadena de conexión cortó el comando en PowerShell. | Guardar la cadena sin `&` con `az containerapp secret set` y volver a asignar las variables. |

## Costo

Se cubre con el crédito de Azure for Students (sin tarjeta; al agotarse, los servicios se detienen y no hay cobro). Estimado mensual: PostgreSQL B1ms ≈ US$16, Container Registry Basic ≈ US$5, Container Apps ≈ US$0–3 dentro de la cuota gratuita.
