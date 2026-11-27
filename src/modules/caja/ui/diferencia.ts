import { aCentavos, deCentavos } from "../../../shared/decimal";
import { calcularDiferencia } from "../domain/caja";

/** "Cuadra", "Sobran 2.00" o "Faltan 5.00". */
export function verDiferencia(contado: string, esperado: string) {
  const diferencia = calcularDiferencia(aCentavos(contado), aCentavos(esperado));
  if (diferencia === 0) return { texto: "Cuadra", cuadra: true };
  const verbo = diferencia > 0 ? "Sobran" : "Faltan";
  return { texto: `${verbo} ${deCentavos(Math.abs(diferencia))}`, cuadra: false };
}
