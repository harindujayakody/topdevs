import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
const key = () => text().primaryKey();
const time = () => integer({ mode: "timestamp_ms" });
const common = () => ({
  id: key(),
  createdAt: time().notNull(),
  updatedAt: time().notNull(),
});
export const user = sqliteTable("user", {
  ...common(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: integer({ mode: "boolean" }).notNull(),
  image: text(),
});
export const session = sqliteTable("session", {
  ...common(),
  expiresAt: time().notNull(),
  token: text().notNull().unique(),
  ipAddress: text(),
  userAgent: text(),
  userId: text().notNull(),
});
export const verification = sqliteTable("verification", {
  ...common(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: time().notNull(),
});
export const account = sqliteTable("account", {
  ...common(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: text().notNull(),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: time(),
  refreshTokenExpiresAt: time(),
  scope: text(),
  password: text(),
});
