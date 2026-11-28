import { dibujarIcono } from "@/shared/ui/icono";

const lados = [192, 512];

export function generateImageMetadata() {
  return lados.map((lado) => ({
    id: String(lado),
    size: { width: lado, height: lado },
    contentType: "image/png",
  }));
}

export default async function Icono({ id }: { id: Promise<string | number> }) {
  return dibujarIcono(Number(await id));
}
