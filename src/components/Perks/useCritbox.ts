import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";

export type RolledCrit = {
  chance: number;
  mult: number;
};

export function useCritbox(playerId: string, serverCode: string) {
  const openCritbox = useMutation(api.perks.openCritbox);
  const [opening, setOpening] = useState(false);
  const [rolled, setRolled] = useState<RolledCrit | null>(null);

  const open = async () => {
    if (opening) return;
    setOpening(true);
    try {
      const result = (await openCritbox({
        playerId,
        serverCode,
      })) as RolledCrit;
      setRolled(result);
    } catch {
      // swallow — error state could be displayed later
    } finally {
      setOpening(false);
    }
  };

  return {
    opening,
    rolled,
    open,
    dismiss: () => setRolled(null),
  };
}
