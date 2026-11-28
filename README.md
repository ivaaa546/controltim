# ControlTim

Control de ventas para negocios, usable en PC y celular. Sin imágenes de productos.

## Puesta en marcha

Requiere Node.js 26 o posterior y PostgreSQL 18 (se usa `uuidv7()`).

```bash
docker start postgres
```

```bash
cp .env.example .env.local
```

Escribe en `.env.local` tus contraseñas y un `BETTER_AUTH_SECRET`:

```bash
openssl rand -base64 32
```

Crea las tablas. Repite este paso cada vez que haya migraciones nuevas en `drizzle/`:

```bash
npm run db:migrate
```

```bash
npm run dev
```

Abre http://localhost:3000/registro y crea tu negocio.

## Usuarios

| Rol | Puede |
|---|---|
| Administrador | Quien registra el negocio. Cambia el nombre del negocio (en **Mi cuenta**; se actualiza también en los comprobantes de ventas anteriores). Gestiona vendedores, sus contraseñas y su descuento máximo, productos y existencias; edita clientes, cobra cualquier venta, anula ventas y abonos, revisa los cierres de caja y ve los reportes |
| Vendedor | Vende, crea clientes y cobra abonos de sus ventas. Abre, usa y cierra la caja. Consulta productos, precios y existencias. No anula, no ve costos ni modifica productos, existencias o datos de clientes |

## Pantallas

- **PC:** menú lateral. **Celular:** barra inferior con Inicio, Vender, Ventas y Caja; el resto está en **Más**.
- **Inicio (administrador):** lo vendido y cobrado hoy, por cobrar, el efectivo que debe haber, últimas ventas, cobros por forma de pago y productos por agotarse.
- **Inicio (vendedor):** lo que se le debe de sus ventas, si la caja está abierta, sus últimas ventas y productos por agotarse. No ve totales del negocio ni el efectivo esperado.
- Modo claro u oscuro según el sistema. Los colores están en `src/app/globals.css` y las clases comunes en `src/shared/ui/estilos.ts`.

## Inventario

- Las existencias solo cambian con movimientos: entrada, conteo físico (con motivo), venta o anulación.
- Un producto no se borra: se marca como no disponible.
- El lector de código de barras USB o Bluetooth escribe en el buscador como un teclado.
- **Cámara:** "Escanear con la cámara" al vender (agrega el producto de ese código) y al crear o editar un producto. Funciona en Android y iPhone. El navegador solo da la cámara con HTTPS o en `localhost`.

### Importar desde Excel

**Productos → Importar Excel** (administrador). Acepta `.xlsx` de hasta 2000 productos; hay una plantilla para descargar.

- La primera fila lleva los títulos. Obligatorios: Código, Nombre, Precio. Opcionales: Código de barras, Categoría, Unidad, Costo, Mínimo, Existencias.
- Muestra qué filas tienen errores antes de guardar e importa las demás.
- Solo crea productos nuevos: los que ya existen (mismo código o código de barras) no se modifican, así que repetir no duplica.
- Para conservar ceros a la izquierda, las columnas de códigos deben tener formato de texto, como en la plantilla.

Cada página y acción del servidor comprueba el acceso con `exigirMiembro` o `exigirAdmin`.

## Contraseñas y acceso

- Mínimo 8 caracteres. Cada usuario cambia la suya en **Mi cuenta**; se cierran sus otras sesiones.
- Se guardan con Argon2id. Las anteriores, guardadas con scrypt, siguen sirviendo y pasan a Argon2id cuando se cambian.
- Cada usuario cambia su correo en **Mi cuenta**, con su contraseña actual. Con correo configurado, se envía un enlace a la dirección nueva y el cambio ocurre al abrirlo (vence en 24 horas); sin él, es inmediato.
- El administrador pone una nueva a un vendedor desde **Usuarios**; se cierran las sesiones del vendedor.
- Si el administrador olvida la suya, quien tiene acceso al equipo la cambia (pide la nueva sin mostrarla):

```bash
npm run clave -- correo@ejemplo.com
```

- **Registro:** abierto por defecto. Para cerrarlo, `REGISTRO_ABIERTO="no"` en `.env.local` y reinicia la aplicación.

### Correo

Opcional. Se activa con `SMTP_HOST`, `CORREO_REMITENTE` y `BETTER_AUTH_URL` en `.env.local` (ver `.env.example`) y reiniciando. Con Gmail se usa una "contraseña de aplicación", no la de la cuenta.

- Aparece **¿Olvidaste tu contraseña?**: envía un enlace que vence en 1 hora; al cambiarla se cierran todas las sesiones.
- Un negocio nuevo debe confirmar su correo antes de ingresar. Las cuentas anteriores, las de vendedores y las restablecidas con `npm run clave` no lo necesitan.
- Los enlaces usan `BETTER_AUTH_URL`: debe ser la dirección con la que se abre la aplicación.
- Si no llega un correo, revisa el registro del servidor ("No se pudo enviar el correo").
- Sin correo configurado, la aplicación no envía nada ni pide confirmación.

### Límite de intentos

| Qué | Límite |
|---|---|
| Ingresar con un mismo correo | 10 cada 15 minutos; ingresar bien reinicia la cuenta |
| Cambiar la propia contraseña o correo (juntos) | 5 cada 15 minutos |
| Registrar negocios, en total | 5 por hora |
| Enlaces enviados a un mismo correo | 3 por hora |

Además, en producción Better Auth limita por dirección IP. Sin un proxy que la fije, esa dirección se puede falsificar; los límites de la tabla no dependen de ella. A cambio, alguien que conozca un correo puede bloquear su ingreso durante 15 minutos.

## Ventas

- **Vender:** busca o escanea, Enter agrega, elige la forma de pago y cobra.
- En el celular y en pantallas angostas son dos pasos: se eligen los productos y **Cobrar** lleva al pago.
- Sin cliente se cobra el total. Con cliente se puede cobrar todo, una parte o nada.
- **Varias formas de pago:** una venta puede cobrarse en efectivo, tarjeta y transferencia a la vez. "Resto" completa lo que falta; el cambio se calcula sobre la parte en efectivo.
- **Descuento:** sobre el total, por monto o porcentaje, con motivo opcional. El administrador no tiene límite; los vendedores, el porcentaje que él fije en **Usuarios** (0 al empezar: no pueden descontar).
- Cada negocio numera sus ventas desde 1. El precio sale del catálogo al cobrar.
- El administrador ve todas las ventas; el vendedor, las suyas.
- El comprobante se imprime o se comparte por WhatsApp y, si hay cliente, muestra el saldo. No es una factura.

## Clientes y cuentas por cobrar

- **Clientes:** se buscan por nombre, identificación o teléfono. Solo el nombre es obligatorio.
- El saldo de una venta es su total menos sus pagos vigentes (no anulados). Las ventas anuladas no se deben.
- **Por cobrar:** quién debe, cuánto y desde la venta pendiente más antigua. El vendedor ve lo de sus ventas.
- **Abonar:** abre la venta pendiente y registra el monto. No admite más que el saldo, y reintentar tras un fallo de conexión no lo duplica.

## Caja

Una sola caja por negocio, por turnos.

- **Abrir:** se indica el efectivo con el que empieza. Con la caja cerrada no se cobra en efectivo; tarjeta, transferencia y crédito siguen funcionando.
- **Entradas y salidas:** gastos, retiros o cambio, siempre con motivo. No puede salir más efectivo del que hay. No se editan: un error se corrige con el movimiento contrario.
- **Cerrar:** se cuenta el efectivo y queda guardado junto con lo que debía haber. No se puede reabrir.
- El vendedor cuenta sin ver cuánto debería haber. El total esperado, las diferencias y los turnos anteriores los ve el administrador.
- Debe haber: fondo + ventas y abonos en efectivo − devoluciones + entradas − salidas.
- Los pagos anteriores a la caja no pertenecen a ningún turno.

## Anulaciones

Solo el administrador, desde el comprobante y siempre con un motivo. No se pueden deshacer.

- **Anular venta:** los productos vuelven al inventario y se anulan todos sus cobros: ese dinero se devuelve al cliente. El comprobante muestra cuánto, quién la anuló, cuándo y por qué.
- **Anular abono:** su monto vuelve a deberse. El dinero recibido al vender no es un abono: se devuelve anulando la venta.
- **Efectivo:** lo que se devuelve sale de la caja abierta, que debe tener suficiente. Un abono cobrado en el turno abierto se descuenta solo; si es de antes, se pregunta si se entrega el dinero.
- Nada se borra ni se modifica: cada pago anulado gana un registro en `anulaciones_de_pago` con su propia fecha. La venta anulada guarda quién, cuándo y el motivo.
- Reintentar no duplica. Si entra un abono mientras se anula una venta, se pide revisar el monto a devolver.

## Reportes

Solo el administrador. Periodos: hoy, ayer, 7 días, este mes, mes pasado o un rango de fechas. Se imprimen o guardan como PDF desde el navegador.

- **Ventas:** total (ya con descuentos) y número de ventas del periodo, los descuentos dados, cuánto falta cobrar y las anuladas.
- **Dinero cobrado:** pagos recibidos en el periodo por forma de pago, con abonos de ventas anteriores. No resta gastos: para el efectivo está la caja.
- **Ganancia:** lo vendido menos el costo que tenía cada producto al venderlo. Sin costo registrado, sale mayor de lo real.
- **Productos:** los de mayor importe en el periodo (antes de descuentos), los que están por agotarse y el valor del inventario. El inventario es el de hoy.
- Una venta o un pago anulado deja de contar en la fecha en que se registró: un reporte pasado puede cambiar.
- Los días son los de `ZONA_HORARIA`; si está vacía, los del servidor.

## Instalar como aplicación

- **Android o PC (Chrome o Edge):** menú del navegador → Instalar aplicación.
- **iPhone (Safari):** Compartir → Agregar a inicio.

Fuera de `localhost` hace falta HTTPS. Necesita conexión: no funciona sin red.

## Copias de seguridad

Copian toda la base desde el contenedor de Docker, que debe estar encendido.

```bash
npm run respaldo
```

Para una copia diaria automática en macOS (a las 13:00; admite `-- --hora 20:30`):

```bash
npm run respaldo:programar
```

- Se guardan en `~/RespaldosControlTim` las 30 más recientes. **Si se daña el equipo se pierden con él:** apunta `RESPALDO_CARPETA` a una carpeta sincronizada con la nube o copia los archivos a otro lugar.
- Si el equipo estaba en reposo a esa hora, la copia se hace al despertar; si estaba apagado, no. Un fallo muestra una notificación y queda en `~/Library/Logs/ControlTim-respaldo.log`.
- Ajustes, como variables de entorno: `RESPALDO_CONTENEDOR` (`postgres`), `RESPALDO_BASE` (`ventas`), `RESPALDO_USUARIO` (`postgres`), `RESPALDO_CARPETA`, `RESPALDO_CONSERVAR`. No se leen de `.env.local`. Tras cambiarlos, o tras actualizar el proyecto, vuelve a programar. Se quita con `npm run respaldo:programar -- --quitar`.
- Una copia contiene todos los datos del negocio y las contraseñas cifradas: guárdala como algo privado. No incluye `.env.local`.

**Restaurar** crea una base nueva y no toca la actual; el comando indica cómo cambiar a ella:

```bash
npm run restaurar -- ~/RespaldosControlTim/ARCHIVO.dump
```

En un equipo nuevo, antes deben existir los usuarios `ventas_admin` y `app_ventas`; el comando lo avisa.

## Comandos

| Comando | Para qué |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Pruebas |
| `npm run build` | Compilación de producción |
| `npm run db:generate` | Crear una migración tras cambiar un `schema.ts` |
| `npm run db:migrate` | Aplicar migraciones |
| `npm run clave -- correo` | Poner una contraseña nueva a una cuenta |
| `npm run respaldo` | Copiar la base de datos ahora |
| `npm run respaldo:programar` | Copia diaria automática (macOS) |
| `npm run restaurar -- archivo` | Restaurar una copia en una base nueva |

## Estructura

```text
src/
├── app/                 rutas y pantallas
├── modules/<modulo>/
│   ├── domain/          reglas del negocio, sin base de datos
│   ├── application/     casos de uso y sus interfaces
│   └── infrastructure/  tablas y acceso a datos
└── shared/              base de datos y utilidades
```

Las dependencias apuntan hacia el dominio. Una carpeta se crea cuando tiene contenido.

## Reglas

- Los datos de un negocio se consultan dentro de `conNegocio`; Row Level Security hace el aislamiento.
- El `negocioId` sale de la sesión del usuario, nunca de un formulario.
- Cada tabla nueva lleva `negocio_id`, la política `aislarPorNegocio()` y claves foráneas que incluyan `negocio_id`. Solo son globales las tablas de acceso: las de Better Auth e `intentos`.
- Dinero y cantidades se calculan como enteros (`src/shared/decimal.ts`).
- Ventas, pagos, anulaciones y movimientos no se borran: la base de datos lo impide.
- Un pago cuenta solo si no tiene anulación: todo cálculo sobre pagos debe excluir los anulados (`ventas/infrastructure/cobros.ts`).
- Todo lo que mueve efectivo guarda su `turno_id` y bloquea antes el turno (`caja/infrastructure/turno.ts`). Orden de bloqueos: venta, caja, productos.
- Revisa el SQL generado: `drizzle-kit` puede crear una clave foránea antes de la restricción única que necesita.
- La aplicación usa `app_ventas`; solo las migraciones usan `ventas_admin`.

## Pendiente

- Publicarlo en un servidor con HTTPS, para usarlo desde cualquier celular
