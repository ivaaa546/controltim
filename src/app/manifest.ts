import type { MetadataRoute } from "next";

/** Permite instalar ControlTim en el celular o la PC como una aplicación. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ControlTim",
    short_name: "ControlTim",
    description: "Control de ventas para tu negocio",
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#14213d",
    theme_color: "#14213d",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png" },
      // El dibujo queda dentro del área segura: el sistema puede recortarlo en círculo.
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [{ name: "Vender", url: "/ventas/nueva" }],
  };
}
