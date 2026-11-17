/**
 * Contrato del núcleo de aplicación: todo lo que se haga dentro de `ejecutar`
 * se confirma junto o se deshace junto.
 *
 * C es el contexto transaccional: los puertos que el caso de uso necesita,
 * todos conectados a la misma transacción.
 */
export interface UnidadDeTrabajo<C> {
  ejecutar<T>(trabajo: (contexto: C) => Promise<T>): Promise<T>;
}
