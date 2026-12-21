import { redirect } from "next/navigation";

/** The v4 preview became the home page. */
export default function V4Preview() {
  redirect("/");
}
