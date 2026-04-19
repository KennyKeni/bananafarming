import { useRef, useState } from "react";

export type PendingOwnClicks = {
  pending: number;
  pendingRef: React.MutableRefObject<number>;
  bump: (delta: 1 | -1) => void;
};

export function usePendingOwnClicks(): PendingOwnClicks {
  const ref = useRef(0);
  const [pending, setPending] = useState(0);
  const bump = (delta: 1 | -1) => {
    const next = Math.max(0, ref.current + delta);
    ref.current = next;
    setPending(next);
  };
  return { pending, pendingRef: ref, bump };
}
