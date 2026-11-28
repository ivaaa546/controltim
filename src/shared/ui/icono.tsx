import { ImageResponse } from "next/og";

/** El icono se dibuja con código: no hay archivos de imagen que mantener. */
export function dibujarIcono(lado: number) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#14213d",
          color: "#fcc419",
          fontSize: lado * 0.4,
          letterSpacing: -lado * 0.02,
        }}
      >
        CT
      </div>
    ),
    { width: lado, height: lado },
  );
}
