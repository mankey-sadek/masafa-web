import type { paths as AuthPaths, components as AuthComponents } from "./auth";
import type { paths as CatalogPaths, components as CatalogComponents } from "./catalog";
import type { paths as RidesPaths, components as RidesComponents } from "./rides";
import type { paths as ParcelsPaths } from "./parcels";
import type { paths as NotificationsPaths, components as NotificationsComponents } from "./notifications";
import type { paths as UsersPaths } from "./users";
import type { paths as PaymentsPaths } from "./payments";
import type { paths as ReportingPaths, components as ReportingComponents } from "./admin-reporting";
import type { paths as OrdersPaths, components as OrdersComponents } from "./orders";

/** كل مسارات الخدمات المستخدمة في اللوحتين (المسارات نسبية لـ /v1). */
export type Paths = AuthPaths & OrdersPaths & CatalogPaths & RidesPaths & ParcelsPaths & NotificationsPaths & ReportingPaths & UsersPaths & PaymentsPaths;

export type TokenPair = AuthComponents["schemas"]["TokenPair"];
export type Me = AuthComponents["schemas"]["Me"];
export type OrderStatus = OrdersComponents["schemas"]["OrderStatus"];
export type FareRuleInput = RidesComponents["schemas"]["FareRule"];
export type PeakWindow = RidesComponents["schemas"]["PeakWindow"];
export type PeakWindowPatch = RidesComponents["schemas"]["PeakWindowPatch"];
export type ZoneInput = CatalogComponents["schemas"]["ZoneInput"];
export type StoreInput = CatalogComponents["schemas"]["StoreInput"];
export type Template = NotificationsComponents["schemas"]["Template"];
export type Campaign = NotificationsComponents["schemas"]["Campaign"];
export type ServiceKpi = ReportingComponents["schemas"]["ServiceKpi"];
export type DayPoint = ReportingComponents["schemas"]["DayPoint"];
export type StoreReport = ReportingComponents["schemas"]["StoreReport"];
export type DriverReport = ReportingComponents["schemas"]["DriverReport"];

/* العروض والبنرات وإعلانات الشركاء (catalog PR 38) */
export type Offer = CatalogComponents["schemas"]["Offer"];
export type OfferInput = CatalogComponents["schemas"]["OfferInput"];
export type OfferType = CatalogComponents["schemas"]["OfferType"];
export type Banner = CatalogComponents["schemas"]["Banner"];
export type BannerInput = CatalogComponents["schemas"]["BannerInput"];
export type BannerPlacement = CatalogComponents["schemas"]["BannerPlacement"];
export type AdPlacement = CatalogComponents["schemas"]["AdPlacement"];
export type AdPlacementKey = CatalogComponents["schemas"]["AdPlacementKey"];
export type AdCampaign = CatalogComponents["schemas"]["AdCampaign"];
