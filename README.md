# ControlTim

Control de ventas para negocios, usable en PC y celular. Sin imágenes de productos.

## Puesta en marcha

Requiere Node.js 22 o posterior y PostgreSQL 18 (se usa `uuidv7()`).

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

Crea las tablas:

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
| Administrador | Quien registra el negocio. Gestiona vendedores, productos y existencias |
| Vendedor | Consulta productos, precios y existencias. No ve costos ni modifica nada |

## Inventario

- Las existencias solo cambian con movimientos: entrada, conteo físico (con motivo) o venta.
- Un producto no se borra: se marca como no disponible.
- El lector de código de barras USB o Bluetooth escribe en el buscador como un teclado.

Cada página y acción del servidor comprueba el acceso con `exigirMiembro` o `exigirAdmin`.
El registro de negocios está abierto a cualquiera y no verifica el correo.

## Ventas

- **Vender:** busca o escanea, Enter agrega, elige la forma de pago y cobra.
- Cada negocio numera sus ventas desde 1. El precio sale del catálogo al cobrar.
- El administrador ve todas las ventas; el vendedor, las suyas.
- El comprobante se imprime o se comparte por WhatsApp. No es una factura.

## Comandos

| Comando | Para qué |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Pruebas |
| `npm run build` | Compilación de producción |
| `npm run db:generate` | Crear una migración tras cambiar un `schema.ts` |
| `npm run db:migrate` | Aplicar migraciones |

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
- Cada tabla nueva lleva `negocio_id`, la política `aislarPorNegocio()` y claves foráneas que incluyan `negocio_id`.
- Dinero y cantidades se calculan como enteros (`src/shared/decimal.ts`).
- Ventas, pagos y movimientos no se borran: la base de datos lo impide.
- La aplicación usa `app_ventas`; solo las migraciones usan `ventas_admin`.

## Pendiente

- Cambio y recuperación de contraseña
- Verificación del correo y límite de intentos en el registro
- Clientes y ventas al crédito (el caso de uso ya las admite)
- Descuentos y pago combinado
- Importar productos desde Excel y escanear con la cámara
- Caja y reportes
- Anulación de ventas y abonos
- Instalación como aplicación (PWA)
