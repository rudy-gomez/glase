# Imagen de la interfaz: exportación estática de Next.js servida por nginx,
# que además reenvía /api a la API (mismo sitio para la cookie de sesión).

FROM node:22-alpine AS construccion
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# "/" hace que el cliente llame a la API en el mismo sitio.
ENV NEXT_PUBLIC_API_URL=/
RUN npm run build

FROM nginx:1.27-alpine
# Dirección HTTPS de la API (se define al desplegar).
ENV API_UPSTREAM=http://localhost:4000
# Que la imagen de nginx exponga los DNS del contenedor en NGINX_LOCAL_RESOLVERS.
ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=construccion /app/out /usr/share/nginx/html
EXPOSE 80
