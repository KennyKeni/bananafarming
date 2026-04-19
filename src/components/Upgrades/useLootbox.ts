import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { type PerkTarget } from "../../../convex/perks/config";

export type RolledLoot = {
  target: PerkTarget;
  multiplier: number;
};

export function useLootbox(playerId: string, serverCode: string) {
  const openLootbox = useMutation(api.perks.openLootbox);
  const [opening, setOpening] = useState(false);
  const [rolled, setRolled] = useState<RolledLoot | null>(null);

  const open = async () => {
    if (opening) return;
    setOpening(true);
    try {
      const result = (await openLootbox({
        playerId,
        serverCode,
      })) as RolledLoot;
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
