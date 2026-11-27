import { auth } from "@/modules/usuarios/infrastructure/auth";

export const GET = (peticion: Request) => auth().handler(peticion);
export const POST = (peticion: Request) => auth().handler(peticion);
