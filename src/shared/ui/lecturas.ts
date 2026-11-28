/**
 * La cámara ve el mismo código muchas veces por segundo. Cuenta una vez, y de
 * nuevo solo si dejó de verse durante `pausa` milisegundos.
 */
export function filtrarRepetidas(pausa = 1500) {
  const vistos = new Map<string, number>();

  return (codigo: string, ahora: number) => {
    const antes = vistos.get(codigo);
    vistos.set(codigo, ahora);
    return antes === undefined || ahora - antes > pausa;
  };
}
