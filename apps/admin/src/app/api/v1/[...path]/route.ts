import { proxyToApi } from "@masafa/api/server";

// BFF: المتصفح يكلم /api/v1/* والخادم يضيف رمز الدخول ويمرر للـ API
export const dynamic = "force-dynamic";
export { proxyToApi as GET, proxyToApi as POST, proxyToApi as PUT, proxyToApi as PATCH, proxyToApi as DELETE };
