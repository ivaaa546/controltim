CREATE TABLE "intentos" (
	"clave" text PRIMARY KEY NOT NULL,
	"cantidad" integer NOT NULL,
	"desde" timestamp with time zone DEFAULT now() NOT NULL
);
