import "server-only";
import { createDb, type DB } from "./client";

const g = globalThis as unknown as { __db?: DB };

/** Lazily connected database (nothing opens until the first query, so builds never touch the database). */
export const db: DB = new Proxy({} as DB, {
  get(_target, prop) {
    const real = (g.__db ??= createDb());
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export * as t from "./schema";
