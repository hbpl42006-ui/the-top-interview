import { forwardPublicForm } from "@/lib/api/public-form";

export async function POST(request: Request) {
  return forwardPublicForm(request, "/api/submissions/contact/", ({ name, email, department, message }) => ({ name, email, department, message }));
}
