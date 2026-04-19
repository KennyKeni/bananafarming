import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { totalCps, type UpgradeKey } from "../../../convex/upgrades/config";
import { usePlayerId } from "../../hooks/usePlayerId";
import { useServer } from "../../contexts/ServerContext";
import { Banana } from "./Banana";
import { useBananaSpawner } from "./useBananaSpawner";

export function FallingBananas() {
  const playerId = usePlayerId();
  const { code: serverCode } = useServer();
  const upgrades = useQuery(api.upgrades.list, { serverCode, playerId });

  const ownedByKey: Partial<Record<UpgradeKey, number>> = {};
  if (upgrades) {
    for (const [key, row] of Object.entries(upgrades) as [
      UpgradeKey,
      { owned: number },
    ][]) {
      ownedByKey[key] = row.owned;
    }
  }
  const cps = totalCps(ownedByKey);
  const { bananas, remove } = useBananaSpawner(cps);

  return (
    <div
      className="falling-bananas pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {bananas.map((b) => (
        <Banana
          key={b.id}
          src={b.img}
          left={b.left}
          duration={b.duration}
          spin={b.spin}
          drift={b.drift}
          onAnimationEnd={() => remove(b.id)}
        />
      ))}
    </div>
  );
}
