CREATE TABLE "anulaciones_de_pago" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"pago_id" uuid NOT NULL,
	"miembro_id" uuid NOT NULL,
	"motivo" text NOT NULL,
	"por_venta" boolean NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "anulaciones_de_pago_negocio_id_pago_id_unique" UNIQUE("negocio_id","pago_id")
);
--> statement-breakpoint
ALTER TABLE "anulaciones_de_pago" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ventas" ADD COLUMN "anulada_en" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ventas" ADD COLUMN "anulada_por" uuid;--> statement-breakpoint
ALTER TABLE "ventas" ADD COLUMN "motivo_anulacion" text;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_negocio_id_id_unique" UNIQUE("negocio_id","id");--> statement-breakpoint
ALTER TABLE "anulaciones_de_pago" ADD CONSTRAINT "anulaciones_de_pago_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anulaciones_de_pago" ADD CONSTRAINT "anulaciones_de_pago_negocio_id_pago_id_pagos_negocio_id_id_fk" FOREIGN KEY ("negocio_id","pago_id") REFERENCES "public"."pagos"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anulaciones_de_pago" ADD CONSTRAINT "anulaciones_de_pago_negocio_id_miembro_id_miembros_negocio_id_id_fk" FOREIGN KEY ("negocio_id","miembro_id") REFERENCES "public"."miembros"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_negocio_id_anulada_por_miembros_negocio_id_id_fk" FOREIGN KEY ("negocio_id","anulada_por") REFERENCES "public"."miembros"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_anulacion_completa" CHECK (num_nonnulls("ventas"."anulada_en", "ventas"."anulada_por", "ventas"."motivo_anulacion") = case when "ventas"."estado" = 'anulada' then 3 else 0 end);--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "anulaciones_de_pago" AS PERMISSIVE FOR ALL TO public USING ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint
-- Una anulación es historial: la aplicación solo puede agregarla.
REVOKE UPDATE, DELETE ON "anulaciones_de_pago" FROM "app_ventas";
