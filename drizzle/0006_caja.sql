CREATE TYPE "public"."tipo_movimiento_de_caja" AS ENUM('entrada', 'salida');--> statement-breakpoint
CREATE TABLE "movimientos_de_caja" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"turno_id" uuid NOT NULL,
	"tipo" "tipo_movimiento_de_caja" NOT NULL,
	"monto" numeric(12, 2) NOT NULL,
	"motivo" text NOT NULL,
	"miembro_id" uuid NOT NULL,
	"clave_idempotencia" uuid NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "movimientos_de_caja_negocio_id_clave_idempotencia_unique" UNIQUE("negocio_id","clave_idempotencia"),
	CONSTRAINT "movimientos_de_caja_monto_positivo" CHECK ("movimientos_de_caja"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "movimientos_de_caja" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "turnos_de_caja" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"abierto_por" uuid NOT NULL,
	"abierto_en" timestamp with time zone DEFAULT now() NOT NULL,
	"fondo_inicial" numeric(12, 2) NOT NULL,
	"clave_idempotencia" uuid NOT NULL,
	"cerrado_por" uuid,
	"cerrado_en" timestamp with time zone,
	"efectivo_contado" numeric(12, 2),
	"efectivo_esperado" numeric(12, 2),
	"nota_cierre" text,
	CONSTRAINT "turnos_de_caja_negocio_id_id_unique" UNIQUE("negocio_id","id"),
	CONSTRAINT "turnos_de_caja_negocio_id_clave_idempotencia_unique" UNIQUE("negocio_id","clave_idempotencia"),
	CONSTRAINT "turnos_de_caja_fondo_no_negativo" CHECK ("turnos_de_caja"."fondo_inicial" >= 0),
	CONSTRAINT "turnos_de_caja_contado_no_negativo" CHECK ("turnos_de_caja"."efectivo_contado" >= 0),
	CONSTRAINT "turnos_de_caja_cierre_completo" CHECK (num_nonnulls("turnos_de_caja"."cerrado_por", "turnos_de_caja"."cerrado_en", "turnos_de_caja"."efectivo_contado", "turnos_de_caja"."efectivo_esperado") in (0, 4))
);
--> statement-breakpoint
ALTER TABLE "turnos_de_caja" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "anulaciones_de_pago" ADD COLUMN "turno_id" uuid;--> statement-breakpoint
ALTER TABLE "pagos" ADD COLUMN "turno_id" uuid;--> statement-breakpoint
ALTER TABLE "movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_negocio_id_turno_id_turnos_de_caja_negocio_id_id_fk" FOREIGN KEY ("negocio_id","turno_id") REFERENCES "public"."turnos_de_caja"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_de_caja" ADD CONSTRAINT "movimientos_de_caja_negocio_id_miembro_id_miembros_negocio_id_id_fk" FOREIGN KEY ("negocio_id","miembro_id") REFERENCES "public"."miembros"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnos_de_caja" ADD CONSTRAINT "turnos_de_caja_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnos_de_caja" ADD CONSTRAINT "turnos_de_caja_negocio_id_abierto_por_miembros_negocio_id_id_fk" FOREIGN KEY ("negocio_id","abierto_por") REFERENCES "public"."miembros"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turnos_de_caja" ADD CONSTRAINT "turnos_de_caja_negocio_id_cerrado_por_miembros_negocio_id_id_fk" FOREIGN KEY ("negocio_id","cerrado_por") REFERENCES "public"."miembros"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "movimientos_de_caja_negocio_id_turno_id_index" ON "movimientos_de_caja" USING btree ("negocio_id","turno_id");--> statement-breakpoint
CREATE UNIQUE INDEX "turnos_de_caja_uno_abierto" ON "turnos_de_caja" USING btree ("negocio_id") WHERE "turnos_de_caja"."cerrado_en" is null;--> statement-breakpoint
CREATE INDEX "turnos_de_caja_negocio_id_abierto_en_index" ON "turnos_de_caja" USING btree ("negocio_id","abierto_en");--> statement-breakpoint
ALTER TABLE "anulaciones_de_pago" ADD CONSTRAINT "anulaciones_de_pago_negocio_id_turno_id_turnos_de_caja_negocio_id_id_fk" FOREIGN KEY ("negocio_id","turno_id") REFERENCES "public"."turnos_de_caja"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_negocio_id_turno_id_turnos_de_caja_negocio_id_id_fk" FOREIGN KEY ("negocio_id","turno_id") REFERENCES "public"."turnos_de_caja"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "anulaciones_de_pago_negocio_id_turno_id_index" ON "anulaciones_de_pago" USING btree ("negocio_id","turno_id");--> statement-breakpoint
CREATE INDEX "pagos_negocio_id_turno_id_index" ON "pagos" USING btree ("negocio_id","turno_id");--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_turno_solo_efectivo" CHECK ("pagos"."turno_id" is null or "pagos"."metodo" = 'efectivo');--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "movimientos_de_caja" AS PERMISSIVE FOR ALL TO public USING ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "turnos_de_caja" AS PERMISSIVE FOR ALL TO public USING ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint
-- La caja es historial: no se borra y, de un turno, la aplicación solo puede registrar su cierre.
REVOKE DELETE ON "turnos_de_caja" FROM "app_ventas";--> statement-breakpoint
REVOKE UPDATE ON "turnos_de_caja" FROM "app_ventas";--> statement-breakpoint
GRANT UPDATE ("cerrado_por", "cerrado_en", "efectivo_contado", "efectivo_esperado", "nota_cierre") ON "turnos_de_caja" TO "app_ventas";--> statement-breakpoint
REVOKE UPDATE, DELETE ON "movimientos_de_caja" FROM "app_ventas";
