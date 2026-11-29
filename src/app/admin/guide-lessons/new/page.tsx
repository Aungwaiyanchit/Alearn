import { notFound } from "next/navigation";
import { GuideLessonFormView } from "@/components/admin/forms/GuideLessonFormView";
import { describeDatabaseConnection } from "@/db/config";
import { listGuideTips } from "@/db/guide-repository";
import { listCategories } from "@/db/repository";
import { isLocalAdminServerPageAllowed } from "@/lib/local-only";

export const dynamic = "force-dynamic";

export default async function NewAdminGuideLessonPage() {
  const allowed = await isLocalAdminServerPageAllowed();
  if (!allowed) {
    notFound();
  }

  const [categories, guideTips] = await Promise.all([
    listCategories(),
    listGuideTips(),
  ]);

  return (
    <GuideLessonFormView
      categories={categories}
      guideTips={guideTips}
      databasePath={describeDatabaseConnection()}
    />
  );
}
