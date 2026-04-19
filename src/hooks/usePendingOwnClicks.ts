import { useRef, useState } from "react";

export type PendingOwnClicks = {
  pending: number;
  pendingRef: React.MutableRefObject<number>;
  bump: (delta: number) => void;
};

export function usePendingOwnClicks(): PendingOwnClicks {
  const ref = useRef(0);
  const [pending, setPending] = useState(0);
  const bump = (delta: number) => {
    const next = Math.max(0, ref.current + delta);
    ref.current = next;
    setPending(next);
  };
  return { pending, pendingRef: ref, bump };
}
