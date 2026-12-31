import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { ADMIN_COOKIE_NAME, revokeAdminToken } from "@/lib/admin/auth";

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
    if (token) {
      await revokeAdminToken(token, undefined, prisma);
    }

    const response = NextResponse.json({
      success: true,
      message: "Platform administrator signed out successfully",
    });

    response.cookies.set({
      name: ADMIN_COOKIE_NAME,
      value: "",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });

    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: "Failed to sign out and revoke administrator session" },
      { status: 500 }
    );
  }
}
