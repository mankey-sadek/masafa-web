import { createSessionHandler } from "@masafa/api/server";

export const dynamic = "force-dynamic";
export const POST = createSessionHandler({ app: "MERCHANT" });
