# مسافة السكة — لوحات الويب (Next.js)

Monorepo (pnpm + Turborepo) يضم لوحة الإدارة ولوحة التاجر/المطعم بمكونات مشتركة.

| المسار | المحتوى |
|---|---|
| `apps/admin` | لوحة الإدارة — منفذ 3001 |
| `apps/merchant` | لوحة التاجر (متوافقة مع الجوال) — منفذ 3002 |
| `packages/tokens` | نظام التصميم "الانطلاق" كمتغيرات CSS + ربطها بـ Tailwind v4 (`theme.css`) |
| `packages/ui` | المكونات المشتركة: Button, Input, Card, Badge, StatCard, حالات الشاشة, DataTable, AppShell |
| `packages/utils` | `formatMoney` (من القروش للجنيه)، `parsePounds`، `commissionOf` (نقاط أساس)، `can()` للصلاحيات |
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
انسخ `.env.example` إلى `.env.local` في كل تطبيق.

## قرارات

- **التقنيات:** Next.js 16 (App Router) + React 19 + TypeScript، Tailwind v4، next-intl 4، TanStack Query/Table، React Hook Form + Zod، Vitest + Playwright.
- **RTL افتراضي:** العربية هي اللغة الافتراضية دائمًا (`localeDetection: false`)، والإنجليزية على `/en`. كل التخطيط بخصائص منطقية (start/end, ps/pe) فيعمل بالاتجاهين.
- **نظام التصميم:** القيم مأخوذة من `design/tokens.json` (اتجاه الانطلاق v0.1). الزر الأساسي أسود، وزر العلامة برتقالي بنص أسود، والروابط orange.700، والخط Readex Pro. عند تحديث tokens.json تتغير القيم في `packages/tokens/tokens.css` فقط.
- **الجداول:** `DataTable` يعمل بالترقيم والفرز من الخادم فقط (`manualPagination`).
- **المال:** كل المبالغ بالقروش (أعداد صحيحة)، ونسب العمولة بنقاط الأساس (1250 = 12.5%).
- **الصلاحيات:** `can(user, "orders:refund")` يدعم `*` و`orders:*`. الواجهة تخفي فقط، والفحص في الخادم.
- **Next 16:** الـ middleware اسمه `src/proxy.ts`.

## مؤقت إلى أن تجهز الخدمات

- `src/lib/session.ts` يرجع مستخدمًا بكل الصلاحيات (حتى تجهز خدمة `auth`).
- بيانات الطلبات تجريبية (`mock-orders.ts` ولوحة التاجر) حتى تجهز عقود OpenAPI؛ بعدها نضيف حزمة `@masafa/api` بعميل مولّد.
- تنبيه الطلب الجديد الصوتي جاهز (`use-new-order-alert.ts`) ويُربط بـ WebSocket في المرحلة 3.
