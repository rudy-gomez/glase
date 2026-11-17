# Sweetly

Plataforma SaaS de gestión para pastelerías con varias sucursales. La documentación de análisis, arquitectura y diseño está en el repositorio [Pasteleria-arquitSoft-02-Rudy](https://github.com/rudy-gomez/Pasteleria-arquitSoft-02-Rudy).

| Carpeta | Contenido |
|---|---|
| `specs/` | Especificaciones SDD por módulo: spec, plan, modelo de datos, contrato OpenAPI y tareas |
| `backend/` | API REST (Node.js, Express, TypeScript, Prisma, PostgreSQL) |
| `frontend/` | Interfaz web y PWA (Next.js, Tailwind CSS) |
| `docker/` | Inicialización de la base de pruebas |

## Ejecución local

```bash
docker compose up -d
cd backend && npm install && npm run db:setup && npm run dev
cd frontend && npm install && npm run dev
```

- Interfaz: http://localhost:3000
- Documentación de la API: http://localhost:4000/api/docs

## Pruebas

```bash
cd backend && npm test
```

Cada cambio en `main` ejecuta la integración continua definida en `.github/workflows/ci.yml`.
