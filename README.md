# wwatch-cli

Polls `eth_getBalance` for a single address and prints every change as it lands.
Built for stub RPC endpoints and local nodes; no wallet, no signing, no deps.

## quick start

```sh
git clone https://github.com/il14feb2/wwatch-cli
cd wwatch-cli
node --experimental-strip-types src/cli.ts 0xabc... --rpc http://localhost:8545 --interval 2000
```

Node 22+ is required because the CLI uses the global fetch and type stripping.

## flags

| flag | default | meaning |
| --- | --- | --- |
| positional address | none | 0x plus 40 hex characters |
| `--rpc <url>` | `http://localhost:8545` | JSON-RPC endpoint |
| `--interval <ms>` | `12000` | delay between polls |
| `--count <n>` | unlimited | stop after n samples |
| `-h`, `--help` | off | print usage |

## output

Each sample prints one line; a delta line follows when the balance moved.

```
2024-05-02T10:15:00.000Z 1.5 ETH
2024-05-02T10:15:12.000Z 1.75 ETH
  up 0.25 ETH -> 1.75 ETH
```

Wei is converted with six decimals and trailing zeros trimmed, so dust below
0.000001 ETH shows as `0 ETH` while the delta still prints the raw difference.

## exit codes

| code | when |
| --- | --- |
| 0 | normal stop, including `--count` reaching its limit |
| 1 | RPC or network failure during a poll |
| 2 | bad flags, missing address, malformed address |

Ctrl-C stops the loop cleanly and prints `stopped`.

## layout

```
src/rpc.ts       json-rpc call, hex quantity helpers
src/watcher.ts   poll loop, delta detection, wei formatting
src/cli.ts       argument parsing and signal handling
tests/           node:test suites
```

## tests

```sh
npm test
```

Runs `node --experimental-strip-types --test tests/*.test.ts`. The watcher takes
an injected fetcher, so tests never touch a socket.
