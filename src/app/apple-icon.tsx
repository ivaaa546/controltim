import { dibujarIcono } from "@/shared/ui/icono";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function IconoDeApple() {
  return dibujarIcono(size.width);
}
