import { redirect } from "next/navigation";

/** The list was ranked by sample view counts. Old links lead to the news until real reads are counted. */
export default function TrendingPage() {
  redirect("/news");
}
