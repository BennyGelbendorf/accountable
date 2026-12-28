// Runs the end-to-end tests in three parts at the same time, each with its own ports and files (E2E_SLOT).
// The speed check is left out, because it needs the computer to itself: `npm test` runs it afterwards.
import concurrently from "concurrently";

const PARTS = 3;

const commands = Array.from({ length: PARTS }, (_, index) => ({
  name: `e2e ${index + 1}/${PARTS}`,
  command: `npm run test:e2e -- --shard=${index + 1}/${PARTS} --grep-invert @speed`,
  env: { E2E_SLOT: String(index + 1) },
}));

concurrently(commands, { group: true }).result.catch(() => {
  process.exitCode = 1;
});
