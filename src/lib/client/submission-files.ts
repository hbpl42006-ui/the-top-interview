/** The same limits as backend/submissions/media.py, which checks everything again. */
export const FILE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "video/mp4"];
export const MIN_TEXT = 50;
const MB = 1024 * 1024;

export type FileProblem = "type" | "empty" | "photoSize" | "videoSize" | "tooMany" | "totalSize";

/** What is wrong with these files together, or null when they can be sent. */
export function fileProblem(files: File[]): FileProblem | null {
  for (const file of files) {
    if (!FILE_TYPES.includes(file.type)) return "type";
    if (file.size === 0) return "empty";
    if (file.type === "video/mp4" ? file.size > 20 * MB : file.size > 10 * MB) return file.type === "video/mp4" ? "videoSize" : "photoSize";
  }
  if (files.length > 5) return "tooMany";
  return files.reduce((sum, file) => sum + file.size, 0) > 25 * MB ? "totalSize" : null;
}

/** Sends a form straight to the API, because videos are too large to pass through the website's own server. */
export async function sendToNewsroom(path: string, body: FormData, texts: { genericError: string; tooManyMessages: string }) {
  let response: Response;
  try {
    response = await fetch(`${process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? ""}/api/submissions/${path}/`, { method: "POST", body });
  } catch {
    throw new Error(texts.genericError);
  }
  if (response.ok) return;
  if (response.status === 429) throw new Error(texts.tooManyMessages);
  const data: unknown = await response.json().catch(() => null);
  const messages = data && typeof data === "object" ? Object.values(data).flat().filter((item) => typeof item === "string") : [];
  throw new Error(messages.join(" ") || texts.genericError);
}
