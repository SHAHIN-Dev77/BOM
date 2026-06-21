import { auth } from "@/auth";
import { redirect } from "next/navigation";
import GlobalChangesClient from "./GlobalChangesClient";

export const metadata = {
  title: "Global Operations | BOM Studio",
  description: "Apply cross-BOM changes to Sub-Assembly components globally",
};

export default async function GlobalChangesPage() {
  const session = await auth();
  if (!session) redirect("/login");

  return <GlobalChangesClient />;
}
