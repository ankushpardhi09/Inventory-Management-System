import { NextResponse } from "next/server";
import { authCookieOptions, signAuthToken, verifyPassword } from "@/lib/auth";
import { getUserByEmail } from "@/lib/store";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const payload = loginSchema.parse(await request.json());
    const user = getUserByEmail(payload.email);

    if (!user) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const passwordMatches = await verifyPassword(payload.password, user.passwordHash);
    if (!passwordMatches) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
    }

    const response = NextResponse.json({ user: { id: user.id, name: user.name, email: user.email } });
    response.cookies.set("ims_auth", signAuthToken(user.id, user.email), authCookieOptions);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid login data";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}