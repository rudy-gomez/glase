# Imagen de la API para Azure Container Apps.
# Antes de construir: npm run contratos (copia los contratos de specs/ a openapi/modulos/).
# Las migraciones no corren aquí: las aplica el despliegue con el usuario administrador.

FROM node:22-alpine AS construccion
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY prisma ./prisma
RUN npx prisma generate
COPY tsconfig*.json ./
COPY src ./src
RUN npx tsc -p tsconfig.build.json

FROM node:22-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY prisma ./prisma
# El cliente de Prisma ya generado (con su motor para Alpine) viene de la etapa de construcción.
COPY --from=construccion /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=construccion /app/dist ./dist
COPY openapi ./openapi

USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:4000/health || exit 1

CMD ["node", "dist/server.js"]
