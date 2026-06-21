import { Suspense } from "react";
import IntermediateBuilder from "./IntermediateBuilder";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-gray-400">Loading...</div>}>
      <IntermediateBuilder />
    </Suspense>
  );
}
