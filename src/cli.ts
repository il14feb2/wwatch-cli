import { pathToFileURL } from "node:url";

import type { RpcOptions } from "./rpc.ts";
import { BalanceWatcher, formatWei } from "./watcher.ts";

export type CliConfig = {
  address: string;
  rpcUrl: string;
  intervalMs: number;
  count: number;
  help: boolean;
};

export class CliError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CliError";
  }
}

export const HELP = `wwatch - watch one address balance over JSON-RPC

usage: wwatch <0xaddress> [flags]

flags:
  --rpc <url>        rpc endpoint (default http://localhost:8545)
  --interval <ms>    poll interval in milliseconds (default 12000)
  --count <n>        stop after n samples (default unlimited)
  -h, --help         print this text

exit codes: 0 ok, 1 runtime failure, 2 bad usage`;

function needValue(argv: string[], index: number, flag: string): string {
  const value = argv[index];
  if (value === undefined || value.startsWith("--")) throw new CliError(`${flag} needs a value`);
  return value;
}

function positiveInt(raw: string, flag: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) throw new CliError(`${flag} expects a positive integer`);
  return value;
}

export function parseArgs(argv: string[]): CliConfig {
  const config: CliConfig = {
    address: "",
    rpcUrl: "http://localhost:8545",
    intervalMs: 12_000,
    count: Number.POSITIVE_INFINITY,
    help: false,
  };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") config.help = true;
    else if (arg === "--rpc") config.rpcUrl = needValue(argv, (i += 1), arg);
    else if (arg === "--interval") config.intervalMs = positiveInt(needValue(argv, (i += 1), arg), arg);
    else if (arg === "--count") config.count = positiveInt(needValue(argv, (i += 1), arg), arg);
    else if (arg.startsWith("-")) throw new CliError(`unknown flag: ${arg}`);
    else positional.push(arg);
  }
  if (config.help) return config;
  if (positional.length !== 1) throw new CliError("expected exactly one address");
  const address = positional[0];
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new CliError("address must be 0x plus 40 hex characters");
  config.address = address;
  return config;
}

export async function main(argv: string[]): Promise<number> {
  let config: CliConfig;
  try {
    config = parseArgs(argv);
  } catch (error) {
    console.error(`wwatch: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
  if (config.help) {
    console.log(HELP);
    return 0;
  }
  const rpc: RpcOptions = { url: config.rpcUrl };
  const watcher = new BalanceWatcher({
    address: config.address,
    rpc,
    intervalMs: config.intervalMs,
    maxSamples: config.count,
    onSample: (sample) => {
      console.log(`${new Date(sample.at).toISOString()} ${formatWei(sample.wei)}`);
    },
    onDelta: (delta, sample) => {
      console.log(`  ${delta.direction} ${formatWei(delta.diff)} -> ${formatWei(sample.wei)}`);
    },
  });
  const shutdown = (): void => {
    watcher.stop();
    console.log("stopped");
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  try {
    await watcher.run();
  } catch (error) {
    console.error(`wwatch: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  } finally {
    process.removeListener("SIGINT", shutdown);
    process.removeListener("SIGTERM", shutdown);
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
