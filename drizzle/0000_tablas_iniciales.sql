CREATE TYPE "public"."tipo_movimiento" AS ENUM('entrada', 'venta', 'ajuste', 'anulacion');--> statement-breakpoint
CREATE TYPE "public"."estado_venta" AS ENUM('completada', 'anulada');--> statement-breakpoint
CREATE TYPE "public"."metodo_pago" AS ENUM('efectivo', 'tarjeta', 'transferencia');--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"identificacion_fiscal" text,
	"telefono" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clientes_negocio_id_id_unique" UNIQUE("negocio_id","id")
);
--> statement-breakpoint
ALTER TABLE "clientes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "categorias" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	CONSTRAINT "categorias_negocio_id_id_unique" UNIQUE("negocio_id","id"),
	CONSTRAINT "categorias_negocio_id_nombre_unique" UNIQUE("negocio_id","nombre")
);
--> statement-breakpoint
ALTER TABLE "categorias" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "movimientos_inventario" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"producto_id" uuid NOT NULL,
	"tipo" "tipo_movimiento" NOT NULL,
	"cantidad" numeric(12, 3) NOT NULL,
	"venta_id" uuid,
	"nota" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "movimientos_cantidad_no_cero" CHECK ("movimientos_inventario"."cantidad" <> 0)
);
--> statement-breakpoint
ALTER TABLE "movimientos_inventario" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "productos" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"categoria_id" uuid,
	"codigo" text NOT NULL,
	"codigo_barras" text,
	"nombre" text NOT NULL,
	"unidad" text DEFAULT 'unidad' NOT NULL,
	"costo" numeric(12, 2) DEFAULT '0' NOT NULL,
	"precio" numeric(12, 2) NOT NULL,
	"stock_minimo" numeric(12, 3) DEFAULT '0' NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "productos_negocio_id_id_unique" UNIQUE("negocio_id","id"),
	CONSTRAINT "productos_negocio_id_codigo_unique" UNIQUE("negocio_id","codigo"),
	CONSTRAINT "productos_negocio_id_codigo_barras_unique" UNIQUE("negocio_id","codigo_barras"),
	CONSTRAINT "productos_precio_no_negativo" CHECK ("productos"."precio" >= 0),
	CONSTRAINT "productos_costo_no_negativo" CHECK ("productos"."costo" >= 0)
);
--> statement-breakpoint
ALTER TABLE "productos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "negocios" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"nombre" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "negocios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "pagos" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"metodo" "metodo_pago" NOT NULL,
	"monto" numeric(12, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pagos_monto_positivo" CHECK ("pagos"."monto" > 0)
);
--> statement-breakpoint
ALTER TABLE "pagos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "venta_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"venta_id" uuid NOT NULL,
	"producto_id" uuid NOT NULL,
	"cantidad" numeric(12, 3) NOT NULL,
	"precio_unitario" numeric(12, 2) NOT NULL,
	"costo_unitario" numeric(12, 2) NOT NULL,
	"subtotal" numeric(12, 2) NOT NULL,
	CONSTRAINT "venta_items_cantidad_positiva" CHECK ("venta_items"."cantidad" > 0)
);
--> statement-breakpoint
ALTER TABLE "venta_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ventas" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"cliente_id" uuid,
	"clave_idempotencia" uuid NOT NULL,
	"estado" "estado_venta" DEFAULT 'completada' NOT NULL,
	"total" numeric(12, 2) NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ventas_negocio_id_id_unique" UNIQUE("negocio_id","id"),
	CONSTRAINT "ventas_negocio_id_clave_idempotencia_unique" UNIQUE("negocio_id","clave_idempotencia"),
	CONSTRAINT "ventas_total_no_negativo" CHECK ("ventas"."total" >= 0)
);
--> statement-breakpoint
ALTER TABLE "ventas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categorias" ADD CONSTRAINT "categorias_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_inventario" ADD CONSTRAINT "movimientos_inventario_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movimientos_inventario" ADD CONSTRAINT "movimientos_inventario_negocio_id_producto_id_productos_negocio_id_id_fk" FOREIGN KEY ("negocio_id","producto_id") REFERENCES "public"."productos"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "productos_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "productos" ADD CONSTRAINT "productos_negocio_id_categoria_id_categorias_negocio_id_id_fk" FOREIGN KEY ("negocio_id","categoria_id") REFERENCES "public"."categorias"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_negocio_id_venta_id_ventas_negocio_id_id_fk" FOREIGN KEY ("negocio_id","venta_id") REFERENCES "public"."ventas"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venta_items" ADD CONSTRAINT "venta_items_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venta_items" ADD CONSTRAINT "venta_items_negocio_id_venta_id_ventas_negocio_id_id_fk" FOREIGN KEY ("negocio_id","venta_id") REFERENCES "public"."ventas"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venta_items" ADD CONSTRAINT "venta_items_negocio_id_producto_id_productos_negocio_id_id_fk" FOREIGN KEY ("negocio_id","producto_id") REFERENCES "public"."productos"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_negocio_id_cliente_id_clientes_negocio_id_id_fk" FOREIGN KEY ("negocio_id","cliente_id") REFERENCES "public"."clientes"("negocio_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "clientes_negocio_id_nombre_index" ON "clientes" USING btree ("negocio_id","nombre");--> statement-breakpoint
CREATE INDEX "movimientos_inventario_negocio_id_producto_id_index" ON "movimientos_inventario" USING btree ("negocio_id","producto_id");--> statement-breakpoint
CREATE INDEX "productos_negocio_id_nombre_index" ON "productos" USING btree ("negocio_id","nombre");--> statement-breakpoint
CREATE INDEX "pagos_negocio_id_venta_id_index" ON "pagos" USING btree ("negocio_id","venta_id");--> statement-breakpoint
CREATE INDEX "venta_items_negocio_id_venta_id_index" ON "venta_items" USING btree ("negocio_id","venta_id");--> statement-breakpoint
CREATE INDEX "ventas_negocio_id_creado_en_index" ON "ventas" USING btree ("negocio_id","creado_en");--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "clientes" AS PERMISSIVE FOR ALL TO public USING ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "categorias" AS PERMISSIVE FOR ALL TO public USING ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "movimientos_inventario" AS PERMISSIVE FOR ALL TO public USING ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "productos" AS PERMISSIVE FOR ALL TO public USING ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "negocios" AS PERMISSIVE FOR ALL TO public USING ("id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("id" = nullif(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "pagos" AS PERMISSIVE FOR ALL TO public USING ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "venta_items" AS PERMISSIVE FOR ALL TO public USING ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint
CREATE POLICY "aislamiento_por_negocio" ON "ventas" AS PERMISSIVE FOR ALL TO public USING ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid) WITH CHECK ("negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid);