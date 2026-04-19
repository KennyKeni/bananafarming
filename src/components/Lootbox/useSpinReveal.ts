import { useEffect, useState } from "react";
import { LONGEST_SPIN_MS } from "../Slot";

export function useSpinReveal(deps: ReadonlyArray<unknown>) {
  const [revealed, setRevealed] = useState(false);
  const [spinKey, setSpinKey] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRevealed(false);
    setSpinKey((k) => k + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    const t = setTimeout(() => setRevealed(true), LONGEST_SPIN_MS + 50);
    return () => clearTimeout(t);
  }, [spinKey]);

  return { revealed, spinKey };
}
