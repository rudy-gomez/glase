# Tareas 003 · Catálogo

Leyenda: **[x]** terminada · **[ ]** pendiente · cada tarea indica su RF y su criterio.

## Fase 1 · Base

- [x] **T201** Modelos `Categoria` y `Producto` con índice único de código por negocio. *(RF04)*

## Fase 2 · Dominio

- [x] **T202** Reglas de precio, unidad y stock mínimo. *(R1, R2, R5)*
- [x] **T203** Normalización y validación del código de barras. *(R3)*
- [x] **T204** Pruebas unitarias del dominio.

## Fase 3 · Casos de uso

- [x] **T205** `RegistrarProducto` y `EditarProducto`. *(CA-03.1 a CA-03.3, CA-03.5)*
- [x] **T206** `BuscarProductos` por nombre, categoría y código con paginación. *(CA-06.1, CA-06.2)*
- [x] **T207** `SubirFoto` con validación de firma y tamaño. *(CA-03.4)*
- [x] **T208** Adaptadores de imágenes: disco y Cloudflare R2.

## Fase 4 · API

- [x] **T209** Contrato OpenAPI del módulo.
- [x] **T210** Rutas y esquemas Zod.
- [x] **T211** Pruebas de API y de aislamiento.

## Fase 5 · Interfaz

- [x] **T212** Catálogo en escritorio: tabla paginada y panel de edición.
- [x] **T213** Catálogo en celular: tarjetas, categorías deslizables y hoja de edición.
- [x] **T214** Escáner de código de barras (cámara y lector USB).
