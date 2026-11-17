# Plan 003 · Catálogo

## Resumen técnico

Módulo en `backend/src/modules/catalogo/`. Gestiona categorías y productos, y publica en `index.ts` la consulta que usa Inventario para validar productos.

## Capas y archivos

```text
catalogo/
├── dominio/
│   ├── producto.ts                Reglas de precio, unidad y stock mínimo
│   ├── codigo-barras.ts           Normalización y validación (R3)
│   └── errores.ts
├── aplicacion/
│   ├── puertos.ts                 ProductoRepository, CategoriaRepository, AlmacenImagenes
│   ├── registrar-producto.ts
│   ├── editar-producto.ts
│   ├── buscar-productos.ts        Nombre, categoría, código y paginación
│   └── subir-foto.ts              Valida formato y tamaño
├── infraestructura/
│   ├── catalogo-prisma.ts         Adaptadores Prisma
│   ├── imagenes-local.ts          Almacén en disco (desarrollo)
│   └── imagenes-r2.ts             Almacén en Cloudflare R2 (producción)
├── presentacion/
│   ├── catalogo.routes.ts
│   └── catalogo.schemas.ts
└── index.ts
```

## Endpoints

| Método | Ruta | Permiso | RF |
|---|---|---|---|
| GET | `/api/v1/categorias` | Con sesión | RF04 |
| POST | `/api/v1/categorias` | `catalogo.gestionar` | RF04 |
| GET | `/api/v1/productos` | Con sesión | RF04, RF09 |
| GET | `/api/v1/productos/codigo/{codigo}` | Con sesión | RF09 |
| GET | `/api/v1/productos/{id}` | Con sesión | RF04 |
| POST | `/api/v1/productos` | `catalogo.gestionar` | RF04 |
| PATCH | `/api/v1/productos/{id}` | `catalogo.gestionar` | RF04 |
| PUT | `/api/v1/productos/{id}/foto` | `catalogo.gestionar` | RF04 |
| GET | `/api/v1/productos/{id}/foto` | Con sesión | RF04 |

Contrato completo: [contracts/openapi.yaml](contracts/openapi.yaml).

## Decisiones

| Decisión | Motivo |
|---|---|
| El almacenamiento de fotos es un puerto con dos adaptadores (disco y R2). | Desarrollar sin cuenta en la nube y cambiar a R2 solo con configuración (patrón Adapter). |
| La foto se sirve a través de la API autorizada. | Un negocio no puede ver fotos de otro. |
| Se valida la firma binaria de la imagen, no solo la extensión. | Evita subir archivos disfrazados. |
| Búsqueda sobre una columna `nombreBusqueda` (minúsculas y sin tildes) con índice por negocio. | Suficiente para catálogos de cientos de productos; se mide antes de usar un motor de búsqueda. |

## Interfaz

- **Escritorio:** tabla con foto, nombre, categoría, precio y código; paginación numerada; panel lateral para crear o editar.
- **Celular:** tarjetas con foto grande, filtro de categorías deslizable y botón para escanear.
- **Escaneo:** cámara con `BarcodeDetector` (o ZXing si el navegador no lo soporta) y lector USB que escribe el código y presiona Enter.

## Pruebas

| Tipo | Qué verifica |
|---|---|
| Unitaria | Precio, unidad y normalización del código de barras. |
| API | CA-03.1 a CA-06.2, incluido que el mismo código puede existir en otro negocio. |
