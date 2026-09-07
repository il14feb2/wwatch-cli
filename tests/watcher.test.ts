import assert from "node:assert/strict";
import test from "node:test";

import { hexToBigInt, toHexQuantity } from "../src/rpc.ts";
import { BalanceWatcher, diffBalances, formatWei } from "../src/watcher.ts";

const ETH = 10n ** 18n;

test("hex quantities round trip", () => {
  assert.equal(hexToBigInt("0x10"), 16n);
  assert.equal(toHexQuantity(255n), "0xff");
  assert.throws(() => hexToBigInt("10"), /invalid hex quantity/);
  assert.throws(() => toHexQuantity(-1n), /negative/);
});

test("formatWei trims trailing zeros", () => {
  assert.equal(formatWei(0n), "0 ETH");
  assert.equal(formatWei(ETH), "1 ETH");
  assert.equal(formatWei(1_500_000_000_000_000_000n), "1.5 ETH");
  assert.equal(formatWei(123n), "0 ETH");
});

test("diffBalances reports direction and magnitude", () => {
  const up = diffBalances(1n, 4n);
  assert.deepEqual(up, { from: 1n, to: 4n, diff: 3n, direction: "up" });
  const down = diffBalances(10n, 7n);
  assert.equal(down?.direction, "down");
  assert.equal(down?.diff, 3n);
  assert.equal(diffBalances(5n, 5n), null);
});

test("watcher emits deltas only when balance changes", async () => {
  const balances = [1n * ETH, 1n * ETH, 3n * ETH];
  const seen: string[] = [];
  let cursor = 0;
  const watcher = new BalanceWatcher({
    address: "0x" + "1".repeat(40),
    rpc: { url: "http://localhost:8545" },
    fetcher: async () => balances[cursor++],
    now: () => 1_700_000_000_000,
    onDelta: (delta) => seen.push(`${delta.direction}:${delta.diff}`),
  });
  await watcher.step();
  await watcher.step();
  await watcher.step();
  assert.deepEqual(seen, [`up:${2n * ETH}`]);
  assert.equal(watcher.sampleCount, 3);
  assert.equal(watcher.latest?.wei, 3n * ETH);
});

test("run stops after maxSamples", async () => {
  let calls = 0;
  const watcher = new BalanceWatcher({
    address: "0x" + "2".repeat(40),
    rpc: { url: "http://localhost:8545" },
    intervalMs: 1,
    maxSamples: 2,
    fetcher: async () => {
      calls += 1;
      return BigInt(calls);
    },
  });
  await watcher.run();
  assert.equal(calls, 2);
});
