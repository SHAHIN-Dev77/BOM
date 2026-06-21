import { auth } from "@/auth";
import RawMaterialListClient from "./RawMaterialListClient";

export const metadata = {
  title: "Raw Material Library | BOM Management",
  description: "Manage your master list of raw materials",
};

export default async function RawMaterialPage() {
  const session = await auth();
  const isSuperUser = (session?.user as any)?.role === "SUPERUSER";

  return <RawMaterialListClient isSuperUser={isSuperUser} />;
}
