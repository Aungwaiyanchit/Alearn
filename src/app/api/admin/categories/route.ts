import { NextResponse } from "next/server";
import { createCategory } from "@/db/admin-repository";
import { getPracticeStats, listCategories } from "@/db/repository";
import { parseCategoryMutationBody } from "@/lib/admin-validation";
import { guardLocalAdminApiRequest } from "@/lib/local-only";

export async function GET(request: Request) {
  const blocked = guardLocalAdminApiRequest(request);
  if (blocked) {
    return blocked;
  }

  try {
    const [categories, stats] = await Promise.all([
      listCategories(),
      getPracticeStats(),
    ]);
    return NextResponse.json({ categories, stats });
  } catch (error) {
    console.error("Admin failed to fetch categories:", error);
    return NextResponse.json(
      { error: "Failed to fetch categories" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const blocked = guardLocalAdminApiRequest(request);
  if (blocked) {
    return blocked;
  }

  try {
    const body: unknown = await request.json();
    const parsed = parseCategoryMutationBody(body);
    if ("error" in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const category = await createCategory(parsed.data);
    const [categories, stats] = await Promise.all([
      listCategories(),
      getPracticeStats(),
    ]);

    return NextResponse.json({ category, categories, stats }, { status: 201 });
  } catch (error) {
    console.error("Admin failed to create category:", error);
    return NextResponse.json(
      { error: "Failed to create category" },
      { status: 500 },
    );
  }
}
