import { cronJobs } from "convex/server";

import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "create the chain, keep blocks coming",
  { minutes: 1 },
  internal.mining.watchdog
);
crons.interval("refresh the BTC price", { minutes: 5 }, internal.price.refresh);
crons.interval(
  "refresh the price charts",
  { minutes: 15 },
  internal.price.refreshCharts
);
crons.interval(
  "expire two-week-old mempool transactions",
  { minutes: 10 },
  internal.mempool.expire
);
crons.interval("drop old faucet claims", { hours: 6 }, internal.faucet.cleanup);

export default crons;
