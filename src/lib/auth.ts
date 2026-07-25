import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { NextRequest } from "next/server";

export const AUTH_COOKIE_NAME = "ims_auth";
const SESSION_DAYS = 7;

type TokenPayload = {
  sub: string;
  email: string;
};

function getSecret() {
  return process.env.JWT_SECRET ?? "inventory-management-secret";
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(userId: number, email: string) {
  return jwt.sign({ sub: String(userId), email } satisfies TokenPayload, getSecret(), {
    expiresIn: `${SESSION_DAYS}d`,
  });
}

export function verifyAuthToken(token: string) {
  const payload = jwt.verify(token, getSecret()) as TokenPayload;
  const userId = Number(payload.sub);

  if (!Number.isFinite(userId) || userId <= 0) {
    throw new Error("Invalid session");
  }

  return { userId, email: payload.email };
}

export function getUserIdFromRequest(request: NextRequest) {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

  if (!token) {
    throw new Error("Unauthorized");
  }

  return verifyAuthToken(token).userId;
}

export function getUserIdFromToken(token?: string) {
  if (!token) {
    return null;
  }

  try {
    return verifyAuthToken(token).userId;
  } catch {
    return null;
  }
}

export const authCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * SESSION_DAYS,
};