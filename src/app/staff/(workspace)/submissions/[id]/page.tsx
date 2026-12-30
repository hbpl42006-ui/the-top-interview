import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubmissionReview } from "@/components/admin/submissions/submission-review";
import { can } from "@/lib/admin/roles";
import { requireStaffCapability, staffGet } from "@/lib/admin/server";
import type { Submission } from "@/lib/admin/submissions";
import type { Named } from "@/lib/admin/types";

export const metadata: Metadata = { title: "Review submission" };

export default async function StaffSubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  const { role } = await requireStaffCapability("submissions");
  const { id } = await params;
  if (!/^[\w-]+$/.test(id)) notFound();
  const [submission, people] = await Promise.all([
    staffGet<Submission>(`submissions/${id}/`).catch((error) => {
      if (error.status === 404) notFound();
      throw error;
    }),
    can(role, "submissions.verify") ? staffGet<Named[]>("submissions/assignees/") : [],
  ]);
  return (
    <SubmissionReview
      key={submission.id}
      submission={submission}
      people={people}
      canReject={can(role, "submissions.all")}
    />
  );
}
