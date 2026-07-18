"use client";

import dynamic from "next/dynamic";

const PetaApp = dynamic(() => import("@/components/map/PetaApp"), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-cream">
      <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-forest/25 border-t-forest" />
    </div>
  )
});

export default function Home() {
  return <PetaApp />;
}
