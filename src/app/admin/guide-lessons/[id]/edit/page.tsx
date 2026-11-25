import { notFound } from "next/navigation";
import { GuideLessonFormView } from "@/components/admin/forms/GuideLessonFormView";
import { describeDatabaseConnection } from "@/db/config";
import { getGuideLessonById, listGuideTips } from "@/db/guide-repository";
import { listCategories } from "@/db/repository";
import { isLocalAdminServerPageAllowed } from "@/lib/local-only";

export const dynamic = "force-dynamic";

interface EditGuideLessonPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditAdminGuideLessonPage({
  params,
}: EditGuideLessonPageProps) {
  const allowed = await isLocalAdminServerPageAllowed();
  if (!allowed) {
    notFound();
  }

  const { id } = await params;
  const [lesson, categories, guideTips] = await Promise.all([
    getGuideLessonById(id),
    listCategories(),
    listGuideTips(),
  ]);

  if (!lesson) {
    notFound();
  }

  return (
    <GuideLessonFormView
      initialLesson={lesson}
      categories={categories}
      guideTips={guideTips}
      databasePath={describeDatabaseConnection()}
    />
  );
}
