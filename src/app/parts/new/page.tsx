import { Suspense } from "react";
import AddPartClient from "./AddPartClient";

export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-gray-400">Loading...</div>}>
      <AddPartClient />
    </Suspense>
  );
}
