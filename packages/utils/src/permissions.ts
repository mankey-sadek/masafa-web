/**
 * الصلاحيات في الواجهة لإخفاء ما لا يملكه المستخدم فقط.
 * الفحص الحقيقي يتم دائمًا في الخادم.
 * أسماء الصلاحيات بصيغة "مورد:فعل" ويجب أن تطابق ما يرجعه auth في رمز JWT.
 */
export type Permission = `${string}:${string}` | "*";

export interface SessionUser {
  id: string;
  role: string;
  permissions: readonly Permission[];
}

/** يدعم "*" لكل شيء و "orders:*" لكل أفعال مورد. */
export function can(user: Pick<SessionUser, "permissions"> | null | undefined, permission: Permission): boolean {
  if (!user) return false;
  const [resource] = permission.split(":");
  return user.permissions.some(
    (p) => p === "*" || p === permission || p === `${resource}:*`,
  );
}

export function canAny(user: Pick<SessionUser, "permissions"> | null | undefined, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => can(user, p));
}
