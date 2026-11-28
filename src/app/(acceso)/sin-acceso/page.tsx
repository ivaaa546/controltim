import { BotonSalir } from "@/modules/usuarios/ui/boton-salir";
import { botonSecundario } from "@/shared/ui/estilos";

export default function PaginaSinAcceso() {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <h1 className="text-lg font-medium">Tu cuenta no tiene acceso</h1>
      <p className="text-sm">Pide al administrador del negocio que la active.</p>
      <BotonSalir className={botonSecundario} />
    </div>
  );
}
