import { auth } from "@/auth";
import SFGListClient from "./SFGListClient";

export const metadata = {
  title: "SFG Library | BOM Management",
  description: "Manage your Semi-Finished Good recipes",
};

export default async function SFGPage() {
  const session = await auth();
  const isSuperUser = (session?.user as any)?.role === "SUPERUSER";

  return <SFGListClient isSuperUser={isSuperUser} />;
}
