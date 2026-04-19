import { useEffect, useRef, useState } from "react";
import { ADJECTIVES, ANIMALS } from "../../../convex/players/names";
import { LONGEST_SPIN_MS, buildStrip } from "./slotUtils";

const SUFFIXES = Array.from({ length: 90 }, (_, i) =>
  (i + 10).toString().padStart(2, "0"),
);

function pick<T>(pool: readonly T[]): T {
  return pool[Math.floor(Math.random() * pool.length)];
}

export { SUFFIXES };

export function useSlotSpin() {
  const [adjFinal, setAdjFinal] = useState<string>(() => pick(ADJECTIVES));
  const [aniFinal, setAniFinal] = useState<string>(() => pick(ANIMALS));
  const [numFinal, setNumFinal] = useState<string>(() => pick(SUFFIXES));
  const [adjStrip, setAdjStrip] = useState<string[]>(() => [adjFinal]);
  const [aniStrip, setAniStrip] = useState<string[]>(() => [aniFinal]);
  const [numStrip, setNumStrip] = useState<string[]>(() => [numFinal]);
  const [spinId, setSpinId] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const stopRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (stopRef.current) clearTimeout(stopRef.current);
    },
    [],
  );

  const spin = () => {
    if (spinning) return;
    const newAdj = pick(ADJECTIVES);
    const newAni = pick(ANIMALS);
    const newNum = pick(SUFFIXES);
    setAdjFinal(newAdj);
    setAniFinal(newAni);
    setNumFinal(newNum);
    setAdjStrip(buildStrip(ADJECTIVES, newAdj));
    setAniStrip(buildStrip(ANIMALS, newAni));
    setNumStrip(buildStrip(SUFFIXES, newNum));
    setSpinId((i) => i + 1);
    setSpinning(true);
    stopRef.current = setTimeout(() => {
      setSpinning(false);
      setAdjStrip([newAdj]);
      setAniStrip([newAni]);
      setNumStrip([newNum]);
    }, LONGEST_SPIN_MS + 50);
  };

  return {
    adjFinal,
    aniFinal,
    numFinal,
    adjStrip,
    aniStrip,
    numStrip,
    spinId,
    spinning,
    spin,
  };
}
