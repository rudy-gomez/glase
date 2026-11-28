# Constitución de Glasé

Principios que toda especificación, plan y línea de código debe respetar. Si una spec contradice este documento, se corrige la spec.

## Cómo se trabaja (Spec-Driven Development)

```text
docs/ (HU, RF, atributos)  →  spec.md  →  plan.md  →  tasks.md  →  código + pruebas  →  commit
         ¿por qué?              ¿qué?       ¿cómo?      ¿en qué orden?
```

1. **spec.md** describe *qué* necesita el usuario, con criterios de aceptación *Dado / Cuando / Entonces*. No menciona tecnología.
2. **plan.md** decide *cómo* construirlo: capas, archivos, endpoints y decisiones técnicas.
3. **data-model.md** define las tablas del módulo.
4. **contracts/openapi.yaml** es el contrato de la API. Se escribe antes del código y se publica en `/api/docs`.
5. **tasks.md** divide el plan en tareas pequeñas (T001, T002…), cada una ligada a un RF y verificable.

Cada carpeta corresponde a un módulo; dentro se citan los HU y RF de `docs/01-analisis-de-sistema/`.

## Principios

### I. Arquitectura limpia por módulos
- El backend se organiza por módulos: Plataforma, Acceso, Catálogo, Inventario, Ventas, Caja y Reportes.
- Dentro de cada módulo: `dominio → aplicacion → infraestructura / presentacion`. Las dependencias apuntan hacia el dominio.
- El dominio no importa Express, Prisma ni ninguna librería de infraestructura (AC05).
- Un módulo usa a otro solo mediante su contrato público (`index.ts`), nunca sus tablas ni sus clases internas.

### II. Aislamiento por negocio (multi-tenant)
- Cada registro de negocio guarda `negocioId`. El negocio se toma **siempre** de la sesión, nunca del cuerpo de la solicitud.
- Un identificador de otro negocio responde **404**, sin revelar que existe (AC04).
- Un empleado solo opera en las sucursales que tiene asignadas y con los permisos que se le otorgaron.

### III. Contrato primero
- Toda ruta existe primero en `contracts/openapi.yaml`.
- Las entradas se validan con Zod; los errores siguen un único formato:
  `{ "error": { "codigo": "PRODUCTO_NO_ENCONTRADO", "mensaje": "…" } }`.
- Las listas se paginan: `{ datos, pagina, porPagina, total, totalPaginas }`.

### IV. Integridad y trazabilidad
- Toda operación que cambia stock se ejecuta en una transacción y registra un movimiento con responsable, fecha, motivo y referencia (AC06, AC07).
- No se borran movimientos: los errores se corrigen con un ajuste nuevo.

### V. Pruebas
- Cada regla del dominio tiene una prueba unitaria (Vitest).
- Cada endpoint tiene al menos una prueba de API contra PostgreSQL real (Supertest).
- El aislamiento entre negocios se prueba en cada módulo.

### VI. Experiencia de uso
- Dos vistas reales: escritorio (barra lateral, tablas paginadas) y celular (PWA con navegación inferior, tarjetas y hojas inferiores).
- Pocas acciones por pantalla, textos claros en español y estados vacíos que indican qué hacer.
- Los productos con código de barras se pueden escanear; los que no tienen código se buscan por nombre, categoría o foto.

### VII. Código legible
- TypeScript estricto, nombres en español del negocio y una responsabilidad por archivo.
- Formato consistente (sangría de 2 espacios, una instrucción por línea).
- Comentarios solo donde explican una regla o una decisión, no lo obvio.

## Sprint 01

| Orden | Módulo | Carpeta | RF |
|---|---|---|---|
| 1 | Plataforma | [001-plataforma](001-plataforma/spec.md) | RF01, RF02 |
| 2 | Acceso | [002-acceso](002-acceso/spec.md) | RF03, RF16 |
| 3 | Catálogo | [003-catalogo](003-catalogo/spec.md) | RF04, RF09 (búsqueda) |
| 4 | Inventario | [004-inventario](004-inventario/spec.md) | RF05, RF06, RF18 |

El orden sigue las dependencias: sin negocio no hay usuarios; sin usuarios no hay sesión; sin productos no hay inventario.

## Sprint 02

| Orden | Módulo | Carpeta | RF |
|---|---|---|---|
| 5 | Caja | [005-caja](005-caja/spec.md) | RF08, RF11, RF12 |
| 6 | Ventas | [006-ventas](006-ventas/spec.md) | RF09, RF10, RF15, RF18 |
| 7 | Reportes | [007-reportes](007-reportes/spec.md) | RF13 |

Caja va antes que Ventas: sin una sesión de caja abierta no se puede cobrar.
