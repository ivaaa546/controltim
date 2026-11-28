# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

ControlTim es un control de ventas para negocios (PC y celular), sin imágenes de productos. Código, interfaz, comentarios y respuestas al usuario van en español. Next.js 16, Drizzle, PostgreSQL 18, Better Auth, Vitest.

`README.md` describe el comportamiento de cada módulo (ventas, caja, anulaciones, reportes, acceso, copias de seguridad). Léelo antes de cambiar una regla de negocio y actualízalo cuando cambie.

## Comandos

```bash
npm run dev                                          # desarrollo
npm run build                                        # compilación de producción
npm run lint
npm test                                             # todas las pruebas
npx vitest run src/modules/ventas/domain/cuenta.test.ts   # un archivo
npx vitest run -t "no duplica"                       # pruebas cuyo nombre coincide
npx tsc --noEmit                                     # tipos
npm run db:generate                                  # migración tras cambiar un schema.ts
npm run db:generate -- --custom --name nombre        # migración SQL escrita a mano
```

Tras añadir o renombrar una ruta, `PageProps<"/ruta">` falla en `tsc` hasta regenerar los tipos con `npx next typegen` o `npm run build`.

## Datos reales

El contenedor de Docker `postgres` y `.env.local` son los del usuario, con datos reales.

- No leas `.env.local`. No ejecutes `npm run db:migrate`, `npm run clave`, `npm run restaurar` ni `npm run respaldo:programar` contra ellos: da el comando al usuario. Avisa cuando un cambio necesite migrar, porque su `next dev` (puerto 3000) toma el código al instante.
- Haz commits solo si se piden.

Para probar de extremo a extremo (no hay pruebas con base de datos en el repositorio):

1. Contenedor temporal `postgres:18-alpine` en otro puerto, con el rol `ventas_admin` dueño de la base y `app_ventas` con `GRANT USAGE` en `public` y privilegios por defecto `SELECT, INSERT, UPDATE, DELETE` sobre las tablas de `ventas_admin`.
2. Migra con el `migrate` de `drizzle-orm/node-postgres/migrator` y una URL fija. `drizzle.config.ts` carga `.env.local`.
3. `npm run build` y `next start` en `127.0.0.1` y otro puerto (no comparte cookies con `localhost:3000`), definiendo todas las variables de `.env.example`: las ya definidas mandan sobre `.env.local`.
4. Los scripts de respaldo usan por defecto el contenedor `postgres`: define `RESPALDO_CONTENEDOR` y `RESPALDO_CARPETA`.

## Arquitectura

Monolito modular: `src/modules/<modulo>/` con las dependencias apuntando hacia el dominio.

- `domain/`: reglas puras, sin base de datos ni framework. Sus errores (`ReglaDeVenta`, `ReglaDeCaja`, `ReglaDeInventario`, `ReglaDeUsuario`) llevan mensajes que se muestran al usuario.
- `application/`: esquemas Zod y casos de uso que escriben contra una interfaz declarada allí mismo, a menudo una "unidad de trabajo" (una transacción). Las pruebas la implementan en memoria. Alguna escritura sin reglas (productos, estado de un vendedor) va de la acción a `infrastructure/`.
- `infrastructure/`: tablas Drizzle (`schema.ts`), implementación de esas interfaces y consultas. Las lecturas no pasan por `application/`: las páginas llaman directamente a `consultas.ts` o `repositorio.ts`.
- `ui/`: Server Actions (`acciones.ts`) y componentes cliente.
- `src/app/` solo compone páginas. Las pantallas que combinan módulos se arman ahí.

En `modules/` y `shared/` los imports son relativos: Vitest no tiene configuración y no resuelve `@/`, que solo se usa en `src/app/`.

### Negocios y acceso

- Cada dato de un negocio se lee y escribe dentro de `conNegocio(negocioId, …)` (`shared/db/negocio.ts`), que activa Row Level Security. `conUsuario` solo sirve para encontrar la membresía.
- Toda página, Server Action y route handler llama a `exigirMiembro` o `exigirAdmin` (`usuarios/infrastructure/sesion.ts`). `negocioId`, `miembroId` y rol salen de ahí, nunca de la petición.
- Una tabla nueva lleva `negocio_id`, `aislarPorNegocio()` y claves foráneas compuestas con `negocio_id`. Solo son globales las de Better Auth e `intentos`.
- La aplicación se conecta como `app_ventas`; las migraciones, como `ventas_admin`.
- Las cuentas se crean solo desde el servidor (el alta por HTTP está desactivada). Los límites de intentos son hooks en `usuarios/infrastructure/auth.ts`. Con SMTP configurado (`shared/correo/`) se activan la recuperación y la confirmación de correo; sin él, las cuentas nacen confirmadas.

### Dinero e historial

- En el código todo es entero (`shared/decimal.ts`): dinero en centavos, cantidades en milésimas, porcentajes en centésimas. La base usa `numeric` y llega como texto.
- Las existencias son la suma de `movimientos_inventario`; no hay columna de saldo.
- Ventas, pagos, movimientos, anulaciones y caja no se borran. Lo imponen `REVOKE` escritos a mano al final de las migraciones: una tabla de historial nueva necesita los suyos.
- Un pago no se modifica: anularlo inserta en `anulaciones_de_pago`. Todo cálculo sobre pagos excluye los anulados (`suAnulacion` y `sumaVigente` en `ventas/infrastructure/cobros.ts`).
- Todo efectivo que entra o sale guarda el `turno_id` de la caja abierta.

### Concurrencia y reintentos

- Bloqueos de fila siempre en este orden: venta (`bloquearVentaConCobros`), caja (`bloquearTurnoAbierto`), productos por id.
- Reintentar nunca duplica: clave de idempotencia generada en el cliente, o el estado ya alcanzado. El caso de uso bloquea primero, busca el intento anterior y solo después comprueba reglas que pueden haber cambiado (caja cerrada, tope de descuento).
- Las acciones devuelven `{ error }` para reglas y validación, y revalidan las rutas afectadas. Si no se sabe si se guardó, marcan `incierto` y el cliente reintenta con la misma clave.

### Next.js (`cacheComponents` y `partialPrefetching`)

- Lo que depende de la petición va dentro de `<Suspense>`. Lo que depende de variables de entorno usa `await connection()` para no fijarse al compilar; `db()` y `auth()` se crean al primer uso por la misma razón.
- Las páginas se conservan al navegar (`Activity`): reinicia avisos, errores, confirmaciones y contraseñas en la limpieza de un efecto, y usa `key` para no arrastrar formularios entre registros.
- En el cliente, `unstable_rethrow` va primero en el `catch` de una Server Action.
- No uses radios en formularios con acciones: React los reinicia. Usa botones (`shared/ui/opciones.tsx`).

## Trampas conocidas

- Revisa el SQL de `drizzle-kit`: ha puesto una clave foránea antes de la restricción única que necesita.
- `scripts/respaldo.mjs` no puede importar nada del proyecto: la tarea diaria ejecuta una copia suya fuera del repositorio.
- `scripts/restablecer-clave.mjs` repite el largo de contraseña de `usuarios/domain/clave.ts`, e importa sin compilar `usuarios/infrastructure/hash-de-clave.mjs`: ese archivo es JavaScript y solo admite imports que Node resuelva.
- `zxing-wasm` va fijado a la versión que usa `barcode-detector`, y `shared/ui/escaner.tsx` apunta a su `.wasm` en `node_modules`.
