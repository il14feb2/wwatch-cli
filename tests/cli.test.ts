import assert from "node:assert/strict";
import test from "node:test";

import { CliError, parseArgs } from "../src/cli.ts";

const ADDRESS = "0x" + "a".repeat(40);

test("defaults point at localhost", () => {
  const config = parseArgs([ADDRESS]);
  assert.equal(config.rpcUrl, "http://localhost:8545");
  assert.equal(config.intervalMs, 12000);
  assert.equal(config.count, Number.POSITIVE_INFINITY);
  assert.equal(config.address, ADDRESS);
});

test("flags override defaults", () => {
  const config = parseArgs([ADDRESS, "--rpc", "http://10.0.0.2:8545", "--interval", "500", "--count", "4"]);
  assert.equal(config.rpcUrl, "http://10.0.0.2:8545");
  assert.equal(config.intervalMs, 500);
  assert.equal(config.count, 4);
});

test("help wins without an address", () => {
  const config = parseArgs(["--help"]);
  assert.equal(config.help, true);
  assert.equal(config.address, "");
});

test("bad input is rejected", () => {
  assert.throws(() => parseArgs([]), CliError);
  assert.throws(() => parseArgs(["0x1234"]), /40 hex/);
  assert.throws(() => parseArgs([ADDRESS, "--count", "0"]), /positive integer/);
  assert.throws(() => parseArgs([ADDRESS, "--wat"]), /unknown flag/);
});
