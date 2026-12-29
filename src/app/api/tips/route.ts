import { forwardPublicForm } from "@/lib/api/public-form";

export async function POST(request: Request) {
  return forwardPublicForm(request, "/api/submissions/news-tips/", ({ name, contact, location, category, description, mediaUrl }) => ({
    source: "NEWS_TIP", name, contact, location, category, description, mediaUrl,
  }));
}
