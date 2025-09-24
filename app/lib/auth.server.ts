import type { Admin, User } from "@prisma/client";
import bcrypt from "bcryptjs";

import { db } from "~/lib/prisma.server";
import { UserRole } from "~/utils/enums";

type AnyUser = Admin | User;

type AdminReturn = {
  email: string;
  firstName: string;
  id: string;
  lastName: string;
  role: typeof UserRole.ADMIN;
};

type _UserReturn = {
  email: string;
  firstName: string;
  id: string;
  lastName: string;
  role: typeof UserRole.USER;
};

export type UserReturn = AdminReturn | _UserReturn;

export async function getUserById(id: AnyUser["id"]): Promise<UserReturn | null> {
  const [admin, user] = await Promise.all([
    db.admin.findUnique({
      where: { id },
      select: {
        email: true,
        firstName: true,
        id: true,
        lastName: true,
        role: true,
      },
    }),
    db.user.findUnique({
      where: { id },
      select: {
        email: true,
        firstName: true,
        id: true,
        lastName: true,
        role: true,
      },
    }),
  ]);

  if (admin) {
    return {
      ...admin,
      role: UserRole.ADMIN,
    } as AdminReturn;
  }

  if (user) {
    return {
      ...user,
      role: UserRole.USER,
    } as _UserReturn;
  }

  return null;
}

export async function verifyLogin(email: string, password: string): Promise<UserReturn | null> {
  const [admin, user] = await Promise.all([
    db.admin.findUnique({ where: { email } }),
    db.user.findUnique({ where: { email } }),
  ]);

  if (admin && (await bcrypt.compare(password, admin.password))) {
    const { password: _password, ...rest } = admin;
    return { ...rest, role: UserRole.ADMIN } as AdminReturn;
  }

  if (user && (await bcrypt.compare(password, user.password))) {
    const { password: _password, ...rest } = user;
    return { ...rest, role: UserRole.USER } as _UserReturn;
  }

  return null;
}
