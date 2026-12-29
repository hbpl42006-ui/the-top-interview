import { forwardPublicForm } from "@/lib/api/public-form";

export async function POST(request: Request) {
  return forwardPublicForm(request, "/api/submissions/newsletter/", ({ email }) => ({ email }));
}
