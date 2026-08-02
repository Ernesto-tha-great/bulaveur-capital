import { adviseAllocation, formatAllocationPlan } from "../advisory/pm";
import { prisma } from "../core/db";
import { logger } from "../core/logger";

/**
 * Bulaveur as Piron's portfolio manager: produce an allocation plan across the
 * pools per the Fund Management Playbook. Uses live pool data if PIRON_API_URL is
 * set, else pass a snapshot describing pool state.
 *   pnpm allocate
 *   pnpm allocate "Stable Yield NAV $4M, reserves 8%, big maturities next week; Locked 90d tier ..."
 */
async function main() {
  const snapshot = process.argv.slice(2).join(" ") || undefined;
  const { plan, poolStateText, costUsd } = await adviseAllocation(snapshot);
  const rec = await prisma.allocationPlan.create({
    data: {
      summary: plan.summary,
      pools: plan.pools as never,
      crossPortfolioNotes: plan.crossPortfolioNotes,
      poolState: poolStateText.slice(0, 4000),
      costUsd,
      status: "draft",
    },
  });
  logger.info({ plan: rec.id, pools: plan.pools.length, costUsd: costUsd.toFixed(4) }, "allocate.done");
  // eslint-disable-next-line no-console
  console.log("\n" + formatAllocationPlan(plan));
  process.exit(0);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
