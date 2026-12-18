import { asc } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { user, type UserRole } from "@/lib/db/schema";

export type StaffUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
};

export async function listStaff(): Promise<StaffUser[]> {
  return getDb()
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
    })
    .from(user)
    .orderBy(asc(user.role), asc(user.name));
}
