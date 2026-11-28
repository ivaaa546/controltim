"use client";

import { useEffect, useRef, useState } from "react";
import { botonSecundario } from "./estilos";
import { filtrarRepetidas } from "./lecturas";
import { Icono } from "./simbolos";

/** Formatos habituales en productos. */
const FORMATOS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf", "qr_code"] as const;

/** El lector se descarga solo al usarlo, desde la propia aplicación. */
async function crearLector() {
  const { BarcodeDetector, prepareZXingModule } = await import("barcode-detector/ponyfill");
  const binario = new URL(
    "../../../node_modules/zxing-wasm/dist/reader/zxing_reader.wasm",
    import.meta.url,
  ).toString();
  prepareZXingModule({
    overrides: {
      // Por defecto lo pediría a un servidor externo.
      locateFile: (ruta: string, prefijo: string) =>
        ruta.endsWith(".wasm") ? binario : prefijo + ruta,
    },
  });
  return new BarcodeDetector({ formats: [...FORMATOS] });
}

function explicar(error: unknown) {
  const nombre = (error as { name?: string }).name;
  if (nombre === "NotAllowedError") {
    return "Permite el acceso a la cámara en el navegador y vuelve a intentarlo.";
  }
  if (nombre === "NotFoundError" || nombre === "OverconstrainedError") {
    return "Este equipo no tiene una cámara disponible.";
  }
  if (nombre === "NotReadableError") return "Otra aplicación está usando la cámara.";
  return "No se pudo usar la cámara.";
}

type Props = {
  /** Recibe cada código leído y devuelve qué decir a quien escanea. */
  onCodigo: (codigo: string) => Promise<string> | string;
  onCerrar: () => void;
};

/** Vista de la cámara que lee códigos hasta que se cierra. */
function Camara({ onCodigo, onCerrar }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [aviso, setAviso] = useState("Abriendo la cámara…");
  // Siempre la versión más reciente, sin reiniciar la cámara al cambiar.
  const alLeer = useRef(onCodigo);
  useEffect(() => {
    alLeer.current = onCodigo;
  }, [onCodigo]);

  useEffect(() => {
    let activa = true;
    let flujo: MediaStream | undefined;
    let espera: ReturnType<typeof setTimeout>;
    const esNueva = filtrarRepetidas();

    async function iniciar() {
      // Sin HTTPS (salvo en este mismo equipo) el navegador no ofrece la cámara.
      if (!navigator.mediaDevices?.getUserMedia) {
        setAviso("La cámara solo funciona con HTTPS o abriendo la aplicación en este equipo.");
        return;
      }
      try {
        const lector = await crearLector();
        flujo = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 } },
          audio: false,
        });
        const pantalla = video.current;
        if (!activa || !pantalla) {
          flujo.getTracks().forEach((pista) => pista.stop());
          return;
        }
        pantalla.srcObject = flujo;
        await pantalla.play();
        setAviso("Apunta al código de barras.");

        async function leer() {
          if (!activa) return;
          try {
            const [codigo] = pantalla!.videoWidth ? await lector.detect(pantalla!) : [];
            if (activa && codigo && esNueva(codigo.rawValue, Date.now())) {
              navigator.vibrate?.(80);
              const respuesta = await alLeer.current(codigo.rawValue);
              if (activa) setAviso(respuesta);
            }
          } catch (error) {
            console.error(error);
            if (activa) setAviso("No se pudo leer. Cierra el lector y ábrelo de nuevo.");
            return;
          }
          espera = setTimeout(leer, 150);
        }
        leer();
      } catch (error) {
        console.error(error);
        if (activa) setAviso(explicar(error));
      }
    }
    iniciar();

    // También al cambiar de página: la cámara no debe quedarse encendida.
    return () => {
      activa = false;
      clearTimeout(espera);
      flujo?.getTracks().forEach((pista) => pista.stop());
    };
  }, []);

  return (
    <div className="flex w-full flex-col gap-2">
      <video
        ref={video}
        muted
        playsInline
        className="aspect-video w-full rounded-lg bg-black object-cover"
      />
      <p role="status" className="text-sm break-words">
        {aviso}
      </p>
      <button
        type="button"
        onClick={onCerrar}
        className={`${botonSecundario} text-sm`}
      >
        Cerrar cámara
      </button>
    </div>
  );
}

type BotonProps = {
  onCodigo: Props["onCodigo"];
  disabled?: boolean;
  unaVez?: boolean;
  /** Solo el icono, para ponerlo junto al buscador. */
  compacto?: boolean;
};

/** Botón que abre el lector. Con `unaVez` se cierra tras el primer código. */
export function Escaner({ onCodigo, disabled, unaVez, compacto }: BotonProps) {
  const [abierto, setAbierto] = useState(false);

  // La página se conserva al navegar: al volver, la cámara empieza cerrada.
  useEffect(() => () => setAbierto(false), []);

  if (!abierto || disabled) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => setAbierto(true)}
        aria-label={compacto ? "Escanear con la cámara" : undefined}
        title={compacto ? "Escanear con la cámara" : undefined}
        className={`${botonSecundario} ${compacto ? "min-h-13 w-13 shrink-0 px-0!" : "text-sm"}`}
      >
        {compacto ? <Icono nombre="camara" className="size-6" /> : "Escanear con la cámara"}
      </button>
    );
  }

  return (
    <Camara
      onCerrar={() => setAbierto(false)}
      onCodigo={async (codigo) => {
        const respuesta = await onCodigo(codigo);
        if (unaVez) setAbierto(false);
        return respuesta;
      }}
    />
  );
}
