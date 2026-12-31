import { NextRequest, NextResponse } from "next/server";
import {
  requirePlatformAdminContext,
  requirePlatformAdminRole,
  PlatformAdminAuthError,
  PlatformAdminForbiddenError,
} from "@/lib/admin/auth";
import { listRegistrations } from "@/lib/admin/registrations-service";
import { AccountStatus } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const admin = await requirePlatformAdminContext(req);
    requirePlatformAdminRole(admin, ["SUPER_ADMIN", "SUPPORT_AGENT"]);

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status") || "ALL";
    const search = searchParams.get("search") || undefined;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "50", 10);

    const result = await listRegistrations({
      status: statusParam as "ALL" | AccountStatus,
      search,
      page,
      limit,
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: unknown) {
    if (error instanceof PlatformAdminAuthError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 401 });
    }
    if (error instanceof PlatformAdminForbiddenError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 403 });
    }
    return NextResponse.json({ success: false, error: "Failed to load registrations" }, { status: 500 });
  }
}
