import { auth } from "@/auth";
import { uploadToCloudinary, cloudinaryConfigured } from "@/lib/cloudinary";
import { can } from "@/lib/admin/roles";
import { handleRoute, ok, unauthorized, RouteError } from "@/lib/api-response";
import { IMAGE_UPLOAD_FOLDERS, type ImageUploadContext } from "@/lib/image-upload";

// Server-side media upload proxy: the browser sends the file here, this
// route forwards it to Cloudinary using the server-only API secret, and
// returns just the resulting URL for the admin form to save on the record.
export async function POST(request: Request) {
  return handleRoute(async () => {
    const session = await auth();
    if (!session?.user || !can(session.user.role, "content.write", "podcasts", "videos")) {
      return unauthorized("Sign in with an editorial account to upload media.");
    }

    if (!cloudinaryConfigured) {
      throw new RouteError(
        "Image uploads are temporarily unavailable. Please try again later.",
        503
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const context = String(formData.get("context") || "") as ImageUploadContext;
    const folder = IMAGE_UPLOAD_FOLDERS[context];
    if (!folder) throw new RouteError("Invalid upload context.", 400);

    if (!(file instanceof File)) {
      throw new RouteError("No file provided.", 400);
    }

    const result = await uploadToCloudinary(file, folder);
    return ok(result, 201);
  });
}
