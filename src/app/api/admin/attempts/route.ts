import { NextResponse } from "next/server";
import { resetAllAttempts } from "@/db/admin-repository";
import { getPracticeStats, listCategories } from "@/db/repository";
import { guardLocalAdminApiRequest } from "@/lib/local-only";

export async function DELETE(request: Request) {
  const blocked = guardLocalAdminApiRequest(request);
  if (blocked) {
    return blocked;
  }

  try {
    const clearedCount = await resetAllAttempts();
    const [categories, stats] = await Promise.all([
      listCategories(),
      getPracticeStats(),
    ]);

    return NextResponse.json({ clearedCount, categories, stats });
  } catch (error) {
    console.error("Admin failed to reset attempts:", error);
    return NextResponse.json(
      { error: "Failed to reset practice attempts" },
      { status: 500 },
    );
  }
}
