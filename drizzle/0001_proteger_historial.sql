-- El historial no se altera desde la aplicación: las ventas se anulan, no se borran.
REVOKE DELETE ON "ventas", "venta_items", "pagos", "movimientos_inventario" FROM "app_ventas";
--> statement-breakpoint
REVOKE UPDATE ON "venta_items", "pagos", "movimientos_inventario" FROM "app_ventas";
