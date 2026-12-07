import type { paths as AuthPaths, components as AuthComponents } from "./auth";
import type { paths as CatalogPaths } from "./catalog";
import type { paths as OrdersPaths, components as OrdersComponents } from "./orders";

/** كل مسارات الخدمات المستخدمة في اللوحتين (المسارات نسبية لـ /v1). */
export type Paths = AuthPaths & OrdersPaths & CatalogPaths;

export type TokenPair = AuthComponents["schemas"]["TokenPair"];
export type Me = AuthComponents["schemas"]["Me"];
export type OrderStatus = OrdersComponents["schemas"]["OrderStatus"];
