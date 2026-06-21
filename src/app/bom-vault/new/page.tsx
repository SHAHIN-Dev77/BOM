import { Suspense } from "react";
import BomVaultNewClient from "./BomVaultNewClient";

export default function BomVaultNewPage() {
  return (
    <Suspense fallback={<div className="p-8 text-gray-400">Loading...</div>}>
      <BomVaultNewClient />
    </Suspense>
  );
}
