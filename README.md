# مسافة السكة — لوحات الويب (Next.js)

Monorepo (pnpm + Turborepo) يضم لوحة الإدارة ولوحة التاجر/المطعم بمكونات مشتركة.

| المسار | المحتوى |
|---|---|
| `apps/admin` | لوحة الإدارة — منفذ 3001 |
| `apps/merchant` | لوحة التاجر (متوافقة مع الجوال) — منفذ 3002 |
| `packages/tokens` | نظام التصميم "الانطلاق" كمتغيرات CSS + ربطها بـ Tailwind v4 (`theme.css`) |
| `packages/ui` | المكونات المشتركة: Button, Input, Card, Badge, StatCard, حالات الشاشة, DataTable, AppShell |
| `packages/utils` | `formatMoney` (من القروش للجنيه)، `parsePounds`، `commissionOf` (نقاط أساس)، `can()` للصلاحيات |
| `packages/api` | أنواع مولّدة من عقود OpenAPI، عميل المتصفح، وطبقة BFF (الجلسة والتمرير للـ API) |
| `packages/i18n` | اللغات (ar افتراضي + en) ونصوص الواجهة المشتركة |
| `packages/tsconfig` | إعدادات TypeScript |

## التشغيل

```bash
pnpm install
pnpm dev:admin      # http://localhost:3001
pnpm dev:merchant   # http://localhost:3002
pnpm build && pnpm typecheck && pnpm test
pnpm --filter @masafa/admin e2e   # Playwright (desktop + mobile) بعد build
```
انسخ `.env.example` إلى `.env.local` في كل تطبيق:

| المتغير | المعنى |
|---|---|
| `API_ORIGIN` | عنوان الـ API بدون `/v1` (مثل `https://api-dev.coditvision.com:8443`). يُقرأ في الخادم فقط. |
| `NEXT_PUBLIC_USE_MOCKS` | `1` = بيانات تجريبية بدون API (للتصميم واختبارات Playwright). يُقرأ وقت البناء. |

## الاتصال بالـ API

- المتصفح لا يكلم الـ API مباشرة ولا يرى رموز الدخول. كل لوحة فيها BFF:
  - `/api/session/{otp,verify,logout}`: دخول بالجوال + OTP (التطبيق `ADMIN` أو `MERCHANT`)، والرموز تُحفظ في كوكيز httpOnly (`ms_at`, `ms_rt`).
  - `/api/v1/*`: يمرر الطلب للـ API ويضيف `Authorization`. عند 401 يجدد الرموز مرة ويعيد المحاولة.
  - `src/proxy.ts` يجدد رمز الدخول المنتهي قبل عرض الصفحة.
- الأنواع تُولّد من `packages/api/openapi/` (نسخة من `platform-services/contracts/openapi`): `pnpm --filter @masafa/api gen`.
- الصلاحيات: الخادم يعطي أدوارًا (ADMIN, SUPPORT, MERCHANT_OWNER, MERCHANT_STAFF) وتُحوَّل لصلاحيات واجهة في `packages/api/src/roles.ts`.
- في dev: رمز OTP يظهر في سجلات خدمة auth.

## قرارات

- **التقنيات:** Next.js 16 (App Router) + React 19 + TypeScript، Tailwind v4، next-intl 4، TanStack Query/Table، React Hook Form + Zod، Vitest + Playwright.
- **RTL افتراضي:** العربية هي اللغة الافتراضية دائمًا (`localeDetection: false`)، والإنجليزية على `/en`. كل التخطيط بخصائص منطقية (start/end, ps/pe) فيعمل بالاتجاهين.
- **نظام التصميم:** القيم مأخوذة من `design/tokens.json` (v0.5، لوحة Mint Glass بمظهر Liquid Glass). الزر الأساسي أسود، وزر العلامة نعناعي #34D399 بنص أسود، والروابط mint.700، والخط IBM Plex Sans Arabic. عند تحديث tokens.json تتغير القيم في `packages/tokens/tokens.css` فقط.
- **الجداول:** `DataTable` يعمل بالترقيم والفرز من الخادم فقط (`manualPagination`).
- **المال:** كل المبالغ بالقروش (أعداد صحيحة)، ونسب العمولة بنقاط الأساس (1250 = 12.5%).
- **الصلاحيات:** `can(user, "orders:refund")` يدعم `*` و`orders:*`. الواجهة تخفي فقط، والفحص في الخادم.
- **Next 16:** الـ middleware اسمه `src/proxy.ts`.

## مؤقت إلى أن تجهز الخدمات

- لوحة التاجر تسحب الطلبات كل 10 ثوانٍ وتنبه صوتيًا على الطلب الجديد، وتنتقل لـ WebSocket في المرحلة 3.
- مؤشرات الإدارة أرقام توضيحية حتى تجهز خدمة admin-reporting.
