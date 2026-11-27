ALTER TABLE "pagos" ADD COLUMN "miembro_id" uuid;--> statement-breakpoint
ALTER TABLE "pagos" ADD COLUMN "clave_idempotencia" uuid;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_negocio_id_miembro_id_miembros_negocio_id_id_fk" FOREIGN KEY ("negocio_id","miembro_id") REFERENCES "public"."miembros"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_negocio_id_clave_idempotencia_unique" UNIQUE("negocio_id","clave_idempotencia");