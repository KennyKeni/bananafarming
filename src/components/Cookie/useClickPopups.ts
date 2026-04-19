import { useCallback, useRef, useState } from "react";

export type Popup = {
  id: number;
  x: number;
  y: number;
  label: string;
  color?: string;
};

const POPUP_LIFETIME_MS = 1000;

export function useClickPopups() {
  const [popups, setPopups] = useState<Popup[]>([]);
  const nextIdRef = useRef(0);

  const spawn = useCallback(
    (label: string, x: number, y: number, color?: string) => {
      const id = nextIdRef.current++;
      setPopups((prev) => [...prev, { id, x, y, label, color }]);
      setTimeout(() => {
        setPopups((prev) => prev.filter((p) => p.id !== id));
      }, POPUP_LIFETIME_MS);
    },
    [],
  );

  return { popups, spawn };
}
