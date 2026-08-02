import { runEquityDeepDive, runSovereignDeepDive, sweepEquityDesk, sweepFixedIncomeDesk } from "../desks/desk";
import { EQUITY_WATCHLIST, FI_REGIONS } from "../desks/registry";

/**
 * Run the research desks (each produces a full deep-dive report via the engine).
 *   pnpm desks equity "Apple Inc."
 *   pnpm desks fi "Nigeria sovereign"
 *   pnpm desks sweep equity        # whole watchlist
 *   pnpm desks sweep fi            # all FI regions
 */
async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const subject = rest.join(" ");
  /* eslint-disable no-console */
  if (cmd === "equity" && subject) {
    const r = await runEquityDeepDive(subject);
    console.log("report:", r.id, "—", r.title);
  } else if (cmd === "fi" && subject) {
    const r = await runSovereignDeepDive(subject);
    console.log("report:", r.id, "—", r.title);
  } else if (cmd === "sweep" && rest[0] === "equity") {
    console.log("equity sweep:", (await sweepEquityDesk()).length, "reports");
  } else if (cmd === "sweep" && rest[0] === "fi") {
    console.log("fi sweep:", (await sweepFixedIncomeDesk()).length, "reports");
  } else {
    console.error(
      `usage:\n  pnpm desks equity "<name>"\n  pnpm desks fi "<region/subject>"\n  pnpm desks sweep equity|fi\n` +
        `watchlist: ${EQUITY_WATCHLIST.map((e) => e.ticker ?? e.name).join(", ")}\nregions: ${FI_REGIONS.map((f) => f.region).join(", ")}`,
    );
    process.exit(1);
  }
  /* eslint-enable no-console */
  process.exit(0);
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
