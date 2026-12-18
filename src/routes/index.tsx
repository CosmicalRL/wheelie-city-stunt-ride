import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

import { mountGame } from "@/game/app";

const TITLE = "Wheelie Kings — motorcycle wheelie stunt game";
const DESCRIPTION =
  "Hold the gas, find the sweet spot and ride the longest wheelie. Pull tricks, bank cash and unlock bikes in the garage.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const ref = useRef<HTMLDivElement>(null);
  // The game is plain canvas + DOM code; React only gives it a place to live.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return mountGame(el);
  }, []);
  return (
    <main>
      <h1 className="sr-only">Wheelie Kings</h1>
      <div ref={ref} />
    </main>
  );
}
