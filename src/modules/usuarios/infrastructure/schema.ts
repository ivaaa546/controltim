import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgPolicy,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { aislarPorNegocio, creadoEn, id } from "../../../shared/db/columnas";
import { negocioId } from "../../negocios/infrastructure/schema";

// user, session, account y verification pertenecen a Better Auth.
// Son globales (sin negocio): el vínculo con un negocio está en `miembros`.

const fecha = (nombre: string) => timestamp(nombre, { withTimezone: true });
const marcas = () => ({
  createdAt: fecha("created_at").notNull().defaultNow(),
  updatedAt: fecha("updated_at").notNull().defaultNow(),
});

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text(),
  ...marcas(),
});

const userId = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

export const session = pgTable(
  "session",
  {
    id: text().primaryKey(),
    userId: userId(),
    token: text().notNull().unique(),
    expiresAt: fecha("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    ...marcas(),
  },
  (t) => [index().on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    userId: userId(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: fecha("access_token_expires_at"),
    refreshTokenExpiresAt: fecha("refresh_token_expires_at"),
    scope: text(),
    password: text(),
    ...marcas(),
  },
  (t) => [index().on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: fecha("expires_at").notNull(),
    ...marcas(),
  },
  (t) => [index().on(t.identifier)],
);

/**
 * Intentos recientes de ingresar, cambiar la clave o registrarse. Global como las
 * tablas de arriba: se cuenta antes de saber de qué negocio es quien intenta.
 */
export const intentos = pgTable("intentos", {
  clave: text().primaryKey(),
  cantidad: integer().notNull(),
  /** Cuándo empezó la ventana que se está contando. */
  desde: fecha("desde").notNull().defaultNow(),
});

export const rolMiembro = pgEnum("rol_miembro", ["admin", "vendedor"]);

export const miembros = pgTable(
  "miembros",
  {
    id: id(),
    negocioId: negocioId(),
    // Único: por ahora cada usuario pertenece a un solo negocio.
    usuarioId: text("usuario_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    rol: rolMiembro().notNull(),
    activo: boolean().notNull().default(true),
    creadoEn: creadoEn(),
  },
  (t) => [
    unique().on(t.negocioId, t.id),
    aislarPorNegocio(),
    pgPolicy("membresia_propia", {
      for: "select",
      to: "public",
      using: sql`${sql.identifier("usuario_id")} = nullif(current_setting('app.usuario_id', true), '')`,
    }),
  ],
);
