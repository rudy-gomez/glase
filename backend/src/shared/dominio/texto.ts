/** Minúsculas y sin tildes, para buscar "Pionono" escribiendo "piónono" o "PIONONO". */
export function normalizarBusqueda(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
}

export function recortar(texto: string): string {
  return texto.trim().replace(/\s+/g, " ");
}
