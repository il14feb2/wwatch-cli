// Minimal JSON-RPC client for eth_getBalance over fetch.
export type RpcOptions = {
  url: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

export type RpcErrorPayload = { code?: number; message?: string };

export class RpcError extends Error {
  readonly code: number;

  constructor(message: string, code: number) {
    super(message);
    this.name = "RpcError";
    this.code = code;
  }
}

let nextId = 1;

export function hexToBigInt(value: unknown): bigint {
  if (typeof value !== "string" || !/^0x[0-9a-fA-F]+$/.test(value)) {
    throw new RpcError(`invalid hex quantity: ${String(value)}`, -32000);
  }
  return BigInt(value);
}

export function toHexQuantity(value: bigint): string {
  if (value < 0n) throw new RpcError("quantity cannot be negative", -32000);
  return `0x${value.toString(16)}`;
}

export async function callRpc<T>(opts: RpcOptions, method: string, params: unknown[]): Promise<T> {
  const doFetch = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 5000);
  try {
    const response = await doFetch(opts.url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
      signal: controller.signal,
    });
    if (!response.ok) throw new RpcError(`http ${response.status} from rpc`, response.status);
    const payload = (await response.json()) as { result?: unknown; error?: RpcErrorPayload };
    if (payload.error) {
      throw new RpcError(payload.error.message ?? "rpc error", payload.error.code ?? -32603);
    }
    return payload.result as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function getBalance(opts: RpcOptions, address: string): Promise<bigint> {
  const raw = await callRpc<string>(opts, "eth_getBalance", [address, "latest"]);
  return hexToBigInt(raw);
}
