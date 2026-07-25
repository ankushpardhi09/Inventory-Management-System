import { NextResponse } from "next/server";
import { authCookieOptions, hashPassword, signAuthToken } from "@/lib/auth";
import { createUser, getUserByEmail } from "@/lib/store";
import { authSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const payload = authSchema.parse(await request.json());

    if (getUserByEmail(payload.email)) {
      return NextResponse.json({ error: "Email is already registered" }, { status: 409 });
    }

    const passwordHash = await hashPassword(payload.password);
    const user = createUser(payload.name, payload.email, passwordHash);

    if (!user) {
      return NextResponse.json({ error: "Could not create account" }, { status: 500 });
    }

    const response = NextResponse.json({ user });
    response.cookies.set("ims_auth", signAuthToken(user.id, user.email), authCookieOptions);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid registration data";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}