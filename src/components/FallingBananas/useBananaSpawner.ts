import { useCallback, useEffect, useRef, useState } from "react";
import yellowImg from "../../assets/bananas-yellow.webp";
import greenImg from "../../assets/bananas-green.webp";

export type Banana = {
  id: number;
  left: number;
  duration: number;
  img: string;
  spin: number;
  drift: number;
};

export const MAX_BANANAS = 25;
const MIN_PERIOD_MS = 200;
const MAX_PERIOD_MS = 2000;
const IMAGES = [yellowImg, greenImg];

function spawnPeriod(cps: number): number {
  const raw = 2000 / Math.sqrt(cps);
  return Math.min(MAX_PERIOD_MS, Math.max(MIN_PERIOD_MS, raw));
}

export function useBananaSpawner(cps: number) {
  const [bananas, setBananas] = useState<Banana[]>([]);
  const nextIdRef = useRef(0);

  useEffect(() => {
    if (cps <= 0) return;
    const period = spawnPeriod(cps);
    const interval = setInterval(() => {
      setBananas((prev) => {
        if (prev.length >= MAX_BANANAS) return prev;
        const id = nextIdRef.current++;
        const duration = 4000 + Math.random() * 3000;
        return [
          ...prev,
          {
            id,
            left: Math.random() * 100,
            duration,
            img: IMAGES[Math.floor(Math.random() * IMAGES.length)],
            spin: Math.floor(Math.random() * 360),
            drift: (Math.random() - 0.5) * 80,
          },
        ];
      });
    }, period);
    return () => clearInterval(interval);
  }, [cps]);

  const remove = useCallback((id: number) => {
    setBananas((prev) => prev.filter((b) => b.id !== id));
  }, []);

  return { bananas, remove };
}
