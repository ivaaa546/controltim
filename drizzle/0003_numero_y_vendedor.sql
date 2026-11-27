ALTER TABLE "negocios" ADD COLUMN "ultima_venta" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ventas" ADD COLUMN "numero" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "ventas" ADD COLUMN "miembro_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_negocio_id_miembro_id_miembros_negocio_id_id_fk" FOREIGN KEY ("negocio_id","miembro_id") REFERENCES "public"."miembros"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_negocio_id_numero_unique" UNIQUE("negocio_id","numero");