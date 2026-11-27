ALTER TABLE "negocios" ADD COLUMN "descuento_maximo_vendedor" numeric(5, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "ventas" ADD COLUMN "descuento" numeric(12, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "ventas" ADD COLUMN "motivo_descuento" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD CONSTRAINT "negocios_descuento_maximo_valido" CHECK ("negocios"."descuento_maximo_vendedor" between 0 and 100);--> statement-breakpoint
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_descuento_no_negativo" CHECK ("ventas"."descuento" >= 0);