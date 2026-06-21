import { Suspense } from "react";
import FullBuilder from "./FullBuilder";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-gray-400">Loading...</div>}>
      <FullBuilder />
    </Suspense>
  );
}
