import { getBalance, type RpcOptions } from "./rpc.ts";

export type Sample = { at: number; wei: bigint };

export type Delta = {
  from: bigint;
  to: bigint;
  diff: bigint;
  direction: "up" | "down";
};

export type WatchOptions = {
  address: string;
  rpc: RpcOptions;
  intervalMs?: number;
  maxSamples?: number;
  fetcher?: (address: string) => Promise<bigint>;
  now?: () => number;
  onSample?: (sample: Sample) => void;
  onDelta?: (delta: Delta, sample: Sample) => void;
};

const WEI_PER_ETH = 10n ** 18n;

export function diffBalances(from: bigint, to: bigint): Delta | null {
  const change = to - from;
  if (change === 0n) return null;
  return {
    from,
    to,
    diff: change < 0n ? -change : change,
    direction: change > 0n ? "up" : "down",
  };
}

export function formatWei(wei: bigint): string {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const whole = abs / WEI_PER_ETH;
  const fraction = (abs % WEI_PER_ETH).toString().padStart(18, "0").slice(0, 6).replace(/0+$/, "");
  const amount = fraction.length > 0 ? `${whole}.${fraction}` : `${whole}`;
  return `${negative ? "-" : ""}${amount} ETH`;
}

export class BalanceWatcher {
  private readonly opts: WatchOptions;
  private last: Sample | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private samples = 0;
  private running = false;

  constructor(opts: WatchOptions) {
    this.opts = opts;
  }

  get latest(): Sample | null {
    return this.last;
  }

  get sampleCount(): number {
    return this.samples;
  }

  async step(): Promise<Delta | null> {
    const clock = this.opts.now ?? Date.now;
    const fetcher = this.opts.fetcher ?? ((address: string) => getBalance(this.opts.rpc, address));
    const wei = await fetcher(this.opts.address);
    const sample: Sample = { at: clock(), wei };
    const delta = this.last ? diffBalances(this.last.wei, wei) : null;
    this.last = sample;
    this.samples += 1;
    this.opts.onSample?.(sample);
    if (delta) this.opts.onDelta?.(delta, sample);
    return delta;
  }

  async run(): Promise<void> {
    const interval = this.opts.intervalMs ?? 12_000;
    const limit = this.opts.maxSamples ?? Number.POSITIVE_INFINITY;
    this.running = true;
    while (this.running && this.samples < limit) {
      await this.step();
      if (!this.running || this.samples >= limit) break;
      await new Promise<void>((resolve) => {
        this.timer = setTimeout(resolve, interval);
      });
    }
    this.running = false;
  }

  stop(): void {
    this.running = false;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
