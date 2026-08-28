# abicoder

On-chain Ethereum ABI encoder and decoder for [TON](https://ton.org). Smart contracts in this repository serialize and deserialize data using the same layout as EVM `AbiCoder`, enabling cross-chain protocols to produce and consume calldata-compatible payloads directly on TON.

The primary use case is bridging and interoperability with EVM chains — in particular the **UTS** (Universal Token Standard) ecosystem (`UTSToken`, `UTSConnector`, `UTSRouter`).

## Features

- **ABI-compatible encoding and decoding** — output matches `ethers.AbiCoder.defaultAbiCoder()` byte-for-byte
- **Rich type support** — `uint`, `int`, `bool`, `address`, fixed/dynamic `bytes`, `string`, static and dynamic arrays, tuples, and user-defined composite types
- **Two contract implementations** — FunC (`AbiCoder`) and Tact (`EncoderSingle`) sharing the same logic
- **Domain-specific helpers** — pre-built schemas for UTS bridge messages (`ChainConfig`, `DeployTokenData`, `DeployConnectorData`, and more)
- **Extensive test suite** — every encode/decode path is verified against `ethers` in `@ton/sandbox`

## How it works

Ethereum ABI packs arguments into 32-byte slots. Dynamic types (strings, bytes, dynamic arrays, nested structs) use a head/tail layout: fixed-size heads in the front, variable data appended with offset pointers.

This project implements that layout on TON using cell trees:

| Input on TON | Representation |
|---|---|
| Simple scalar (`uint256`, `bool`, …) | Single cell with a normalized 32-byte slot |
| `string` / dynamic `bytes` | Linked list of cells (StringTail), split into 256-bit chunks |
| Static array of scalars | Cell tree with one slot per element |
| Dynamic array of complex types | Linked list where each element holds data in ref #0 and the next element in ref #1 |

The core API accepts three maps:

- **`values`** — indexed input values as cells
- **`types`** — indexed type descriptors (packed 32-bit flags)
- **`tuples`** — user-defined composite type layouts (for `TUPLE` and custom type IDs ≥ 8)

Encoding produces a cell tree where each leaf is one EVM slot. Decoding reverses the process and returns a map of decoded values.

## Type system

Types are packed into a single 32-bit integer:

```
┌──────────────┬─────────────┬────────────────┬──────────────────┐
│  base type   │  type size  │ array modifier │ static array size│
│   (8 bits)   │  (9 bits)   │   (2 bits)     │    (13 bits)     │
└──────────────┴─────────────┴────────────────┴──────────────────┘
```

**Base types**

| Constant | Value | Description |
|---|---|---|
| `UINT` | 1 | Unsigned integer |
| `INT` | 2 | Signed integer |
| `BYTESF` | 3 | Fixed-size bytes |
| `ADDRESS` | 4 | EVM address (20 bytes, left-padded) |
| `BOOL` | 5 | Boolean |
| `STRING` | 6 | UTF-8 string |
| `BYTESD` | 7 | Dynamic bytes |
| `TUPLE` | 8+ | User-defined composite type (ID ≥ 8) |

**Array modifiers**

| Constant | Value | Description |
|---|---|---|
| `SINGLE` | 0 | Scalar |
| `STATICARRAY` | 1 | Fixed-length array |
| `DYNAMICARRAY` | 2 | Dynamic array |

Use `createType(baseType, baseTypeSize, arrayModifier, arraySize)` to build a descriptor. The same constants and helpers are available in TypeScript (`tests/utils.ts`) and on-chain via getter methods.

## Contracts

### `AbiCoder` (FunC)

Main FunC contract compiled from `contracts/abi_coder.fc` with encode/decode logic in `encode.fc` and `decode.fc`.

Key getters:

| Getter | Description |
|---|---|
| `get_encoded(values, types, tuples)` | ABI-encode inputs → cell tree |
| `get_decoded(data, types, tuples)` | ABI-decode data → cell map |
| `get_view_create_type(...)` | Pack a type descriptor |
| `get_view_encode_chain_config(...)` | Encode a `ChainConfig` struct |
| `decode_token_dataas(data)` | Decode `DeployTokenData` |
| `decode_connector_dataas(data)` | Decode `DeployConnectorData` |

### `EncoderSingle` (Tact)

Tact reimplementation in `contracts/encoder_single.tact`, importing shared modules:

- `abi_shared.tact` — constants and type flags
- `abi_encode.tact` — encoding engine
- `abi_decode.tact` — decoding engine
- `abi_helpers.tact` — normalization helpers
- `abi_shared_functions.tact` — shared utilities

Key getters mirror the FunC contract (`encodedAsCell`, `decodedAsMap`, `encodeInnerExecute`, etc.) plus typed decode methods for UTS domain structs.

## UTS domain types

Built-in schemas for cross-chain bridge operations:

- **`ChainConfig`** — destination chain settings (min gas limit, decimals, paused flag, peer address)
- **`RequestToUpdateConfig`** — batch update of chain configs keyed by chain ID
- **`DeployTokenData`** — parameters for deploying a bridged `UTSToken`
- **`DeployConnectorData`** — parameters for deploying a `UTSConnector` wrapping an ERC-20

Type descriptions for tuples are returned by getters such as `get_view_chain_config_type_description()` (FunC) or `getChainConfigTypeDescription()` (Tact).

## Project structure

```
abicoder/
├── contracts/
│   ├── abi_coder.fc          # FunC entry point
│   ├── encode.fc / decode.fc # FunC encode/decode engine
│   ├── shared.fc             # FunC shared utilities
│   ├── dict_utils.fc           # Dictionary helpers
│   ├── encoder_single.tact   # Tact entry point
│   ├── abi_encode.tact       # Tact encoding engine
│   ├── abi_decode.tact       # Tact decoding engine
│   ├── abi_shared.tact       # Shared constants
│   ├── abi_helpers.tact      # Normalization helpers
│   └── abi_shared_functions.tact
├── wrappers/
│   ├── AbiCoder.ts           # FunC contract wrapper
│   ├── AbiCoder.compile.ts
│   ├── EncoderSingle.ts      # Tact contract wrapper (re-exports build output)
│   └── EncoderSingle.compile.ts
├── tests/
│   ├── AbiCoderEncode.spec.ts
│   ├── AbiCoderDecode.spec.ts
│   ├── EncoderSingleEncode.spec.ts
│   ├── EncoderSingleDecode.spec.ts
│   ├── TonEncoder.ts         # Test helper for building value/type maps
│   └── utils.ts              # Type constants, cell tree utilities
└── scripts/
    ├── deployAbiCoder.ts
    └── incrementAbiCoder.ts
```

## Getting started

### Prerequisites

- Node.js 18+
- npm or yarn

### Install

```bash
npm install
# or
yarn install
```

### Build

Compile both contracts:

```bash
npx blueprint build
# or
yarn blueprint build
```

When prompted, select `AbiCoder` (FunC) and/or `EncoderSingle` (Tact).

### Test

Tests run in `@ton/sandbox` and compare on-chain output against `ethers.AbiCoder`:

```bash
npm test
# or
npx blueprint test
```

Test suites:

| File | Contract | Coverage |
|---|---|---|
| `AbiCoderEncode.spec.ts` | FunC | Encoding |
| `AbiCoderDecode.spec.ts` | FunC | Decoding |
| `EncoderSingleEncode.spec.ts` | Tact | Encoding |
| `EncoderSingleDecode.spec.ts` | Tact | Decoding |

### Deploy

Deploy the FunC `AbiCoder` contract:

```bash
npx blueprint run deployAbiCoder
```

Configure the target network in Blueprint as usual (testnet/mainnet/local).

## Encoding and decoding for EVM compatibility

The test suite verifies that on-chain TON encoding/decoding produces **byte-for-byte identical** output to `ethers.AbiCoder.defaultAbiCoder()`. The workflow is always the same:

1. **Define the ABI schema** (types in Solidity/ethers notation).
2. **On EVM** — encode/decode with `ethers`.
3. **On TON** — represent each value as a `Cell`, describe types with packed 32-bit flags, call the contract getter.
4. **Compare** — flatten the result cell tree to hex with `buildString()` and match against ethers output with `formatHexString()`.

```
EVM (ethers)                         TON (abicoder)
─────────────                        ────────────────
encode(types, values)  ◄──────────►  get_encoded / getEncodedAsCell
  → 0xABCD...hex                       → Cell tree → buildString() → hex

decode(hex, types)     ◄──────────►  get_decoded / getDecodedAsMap
                                       ← buildCellTreeFromHex(hex)
```

All helpers below live in `tests/utils.ts` and `tests/TonEncoder.ts` — the tests import them directly.

### EVM side (ethers)

Use standard ABI encoding. This is the reference implementation every test compares against:

```typescript
import { ethers } from 'ethers';

const types = ['uint256', 'address', 'string'];
const values = [42n, '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', 'Hello world!'];

const hex = ethers.AbiCoder.defaultAbiCoder().encode(types, values);
// → 0x0000...002a0000...f44e0000...0060...48656c6c6f20776f726c6421

// Decode back:
const decoded = ethers.AbiCoder.defaultAbiCoder().decode(types, hex);
```

For structs, use `tuple(...)` notation:

```typescript
const types = ['tuple(uint256[], tuple(bytes, uint64, uint8, bool)[])'];
const values = [[
    [1n, 2n],                                          // uint256[]
    [['0x' + peerHex, 300_000n, 18n, true], ...],     // ChainConfig[]
]];
const hex = ethers.AbiCoder.defaultAbiCoder().encode(types, values);
```

### TON side — type descriptors

Map each ABI type to a packed descriptor via `createType(baseType, baseTypeSize, arrayModifier, arraySize)`:

| ABI type | `createType(...)` call |
|---|---|
| `uint256` | `createType(UINT, 256n, SINGLE, 0n)` |
| `uint8` | `createType(UINT, 8n, SINGLE, 0n)` |
| `int256` | `createType(INT, 256n, SINGLE, 0n)` |
| `bool` | `createType(BOOL, 0n, SINGLE, 0n)` |
| `address` | `createType(ADDRESS, 0n, SINGLE, 0n)` |
| `bytes` / `bytesN` (dynamic) | `createType(BYTESD, 0n, SINGLE, 0n)` |
| `bytes32` (fixed) | `createType(BYTESF, 32n, SINGLE, 0n)` |
| `bytes1` | `createType(BYTESF, 1n, SINGLE, 0n)` |
| `string` | `createType(STRING, 0n, SINGLE, 0n)` |
| `uint256[]` | `createType(UINT, 256n, DYNAMICARRAY, 0n)` |
| `uint256[3]` | `createType(UINT, 256n, STATICARRAY, 3n)` |
| `string[]` | `createType(STRING, 0n, DYNAMICARRAY, 0n)` |
| custom struct | register in `tuples` with ID ≥ 8, use that ID as `baseType` |

For user-defined structs (tuples), assign a unique type ID (e.g. `33n`) and register its field layout:

```typescript
const CHAIN_CONFIG_TYPE = 33n;
const chainConfigDesc = createTupleDescription([
    createType(BYTESD, 0n, SINGLE, 0n),   // bytes peer_address
    createType(UINT, 64n, SINGLE, 0n),   // uint64 min_gas_limit
    createType(UINT, 8n, SINGLE, 0n),    // uint8 decimals
    createType(BOOL, 0n, SINGLE, 0n),    // bool paused
]);
tuples.set(CHAIN_CONFIG_TYPE, chainConfigDesc);

// ChainConfig[] — dynamic array of the custom type:
const DYNAMIC_CHAIN_CONFIG = createType(CHAIN_CONFIG_TYPE, 0n, DYNAMICARRAY, 0n);
```

### TON side — preparing values as cells

Each ABI value must be converted to a `Cell` **before** passing to the encoder. The cell layout mirrors how the on-chain engine reads data:

| ABI type | Cell representation | Helper |
|---|---|---|
| `uintN` / `intN` | 256-bit slot (value right-aligned) | `uintCell(value)` |
| `bool` | `1` or `0` in a 256-bit slot | `boolCell(value)` |
| `address` | 96 zero bits + 160-bit address | `addressCell(0x...n)` |
| `bytes` / `bytesN` (dynamic) | raw bytes in a buffer cell | `beginCell().storeBuffer(buf).endCell()` |
| `bytes32` (fixed) | 32 raw bytes | `beginCell().storeBuffer(buf).endCell()` |
| `string` | UTF-8 bytes in a buffer cell | `beginCell().storeBuffer(utf8).endCell()` |
| `uint256[]` | linked list of 256-bit cells | `encode32BytesArrayToCell([a, b, c])` |
| dynamic array of complex types | binary tree via refs | `buildCellTreeFromCellArray([cell1, cell2])` |
| struct / tuple | nested refs per field | `createTupleCell([field1, field2, ...])` |
| long hex / bytes (>32 bytes) | 256-bit chunks linked by refs | `buildCellTreeFromHex(hex)` |

**Important details from the tests:**

- **Address** — 20-byte EVM address as `bigint`, stored with 96-bit left padding: `storeUint(0, 96).storeUint(addr, 160)`.
- **Dynamic `bytes`/`string`** — store the raw payload in a cell; the encoder adds the ABI length prefix and offset slots automatically.
- **Long byte sequences** (e.g. TON peer addresses, 33+ bytes) — use `buildCellTreeFromHex()` which splits data into 256-bit chunks linked by cell refs.
- **Dynamic arrays of scalars** (`uint256[]`) — `encode32BytesArrayToCell()` builds a singly-linked list where each cell holds one 256-bit slot.
- **Dynamic arrays of structs** — encode each element with `createTupleCell(...)`, then wrap with `buildCellTreeFromCellArray([...])`. The tree uses ref #0 for the element data and ref #1 for the next element.
- **Static arrays** — same linked-list layout as dynamic scalar arrays, but the type descriptor uses `STATICARRAY` with the fixed size.
- **Nested structs** — `createTupleCell` stores the first field in ref #0; remaining fields form a nested chain in ref #1.

### Encoding on TON

Build indexed dictionaries `values` and `types` (and `tuples` for custom types), then call the getter:

```typescript
import { Dictionary } from '@ton/core';
import { TonEncoder } from './tests/TonEncoder';
import { uintCell, addressCell, buildString, formatHexString } from './tests/utils';

// --- simple types: uint256, address, string ---
const encoder = new TonEncoder();
encoder.addValue(uintCell(42n), encoder.UINT256);
encoder.addValue(addressCell(0x742d35cc6634c0532925a3b844bc454e4438f44en), encoder.createType(ADDRESS, 0n, SINGLE, 0n));
encoder.addValue(
    beginCell().storeBuffer(Buffer.from('Hello world!', 'utf-8')).endCell(),
    encoder.STRING,
);

const encodedCell = await abiCoder.getEncoded(encoder.values, encoder.types, encoder.tuplesData);

// Verify against ethers:
const ethersHex = ethers.AbiCoder.defaultAbiCoder().encode(
    ['uint256', 'address', 'string'],
    [42, '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', 'Hello world!'],
);
expect(buildString(encodedCell)).toEqual(formatHexString(ethersHex));
```

**Structs and arrays** — register tuple descriptions, build nested cells, pass a single root tuple:

```typescript
// ChainConfig = (bytes, uint64, uint8, bool)
function encodeChainConfig(peerHex: string, gas: bigint, dec: bigint, paused: boolean): Cell {
    return createTupleCell([
        buildCellTreeFromHex(peerHex.replace(/^0x/, '')),
        uintCell(gas),
        uintCell(dec),
        boolCell(paused),
    ]);
}

// ChainConfigUpdate = (uint256[], ChainConfig[])
const allowedChainIdsCell = encode32BytesArrayToCell([1n, 2n]);
const chainConfigsCell = buildCellTreeFromCellArray([
    encodeChainConfig(peerHex1, 300_000n, 18n, true),
    encodeChainConfig(peerHex2, 200_000n, 10n, false),
]);
const updateCell = createTupleCell([allowedChainIdsCell, chainConfigsCell]);

values.set(0n, updateCell);
types.set(0n, CHAIN_CONFIG_UPDATE_TYPE_ID);  // registered in tuples
```

For UTS domain structs (`ChainConfig`, `DeployTokenData`, `DeployConnectorData`), prefer the built-in contract getters — they handle the type maps and cell layout for you:

| Struct | FunC getter | Tact getter |
|---|---|---|
| `ChainConfig` | `get_view_encode_chain_config(...)` | `getViewEncodeChainConfig(...)` |
| `ChainConfigUpdate` | `get_view_chain_config_update_cell(...)` | `getViewChainConfigUpdateCell(...)` |
| full config update | `get_encode_new_configs_full(...)` | `getEncodeNewConfigsFull(...)` |
| `DeployTokenData` type desc | `get_view_get_deploy_token_data_type_description()` | `getViewGetDeployTokenDataTypeDescription()` |
| `DeployConnectorData` type desc | `get_view_get_deploy_connector_data_type_description()` | `getViewGetDeployConnectorDataTypeDescription()` |

### Decoding on TON

Decoding is the reverse: take EVM-encoded hex, convert to a cell tree, pass the **same type schema**, read back values.

```typescript
// 1. Encode on EVM (or receive calldata from an EVM tx)
const hex = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

// 2. Convert hex → cell tree (256-bit chunks linked by refs)
const dataCell = buildCellTreeFromHex(hex.replace(/^0x/, ''));

// 3. Describe the output types (same as for encoding)
const typesTon = Dictionary.empty<bigint, bigint>();
typesTon.set(0n, createType(UINT, 256n, SINGLE, 0n));
typesTon.set(1n, createType(ADDRESS, 0n, SINGLE, 0n));
typesTon.set(2n, createType(STRING, 0n, SINGLE, 0n));

// 4. Decode on-chain
const decoded = await abiCoder.getDecoded(dataCell, typesTon, tuples);

// 5. Read values from the returned map
const n = decoded.get(0n)!.beginParse().loadUintBig(256);          // 42n
const addr = decoded.get(1n)!.beginParse().loadUintBig(160);       // address
const str = decoded.get(2n)!.beginParse().loadStringTail();        // "Hello world!"
```

For complex structs, register the tuple type descriptions (identical to encoding), then either:

- use `getDecodedAsMap(data, types, tuples)` and walk the cell tree manually, or
- use typed decoders: `decode_token_dataas(data)`, `decode_connector_dataas(data)`, etc.

**Decoding `DeployTokenData` from EVM calldata** (from `AbiCoderDecode.spec.ts`):

```typescript
const enc = new TonEncoder();

// Register ChainConfig and DeployTokenData schemas
const CHAIN_CONFIG_TYPE = 33n;
enc.addTuple(CHAIN_CONFIG_TYPE, [enc.BYTES, enc.UINT64, enc.UINT8, enc.BOOL]);
const DYNAMIC_CHAIN_CONFIG = enc.createType(CHAIN_CONFIG_TYPE, 0n, DYNAMICARRAY, 0n);

const DEPLOY_TOKEN_DATA_TYPE = 44n;
enc.addTuple(DEPLOY_TOKEN_DATA_TYPE, [
    enc.BYTES, enc.STRING, enc.STRING, enc.UINT8,
    enc.UINT256, enc.UINT256,
    enc.BOOL, enc.BOOL, enc.BOOL, enc.BOOL, enc.BOOL,
    enc.BYTES, enc.UINT256ARRAYD, DYNAMIC_CHAIN_CONFIG, enc.BYTES32,
]);
enc.addType(DEPLOY_TOKEN_DATA_TYPE);

// EVM hex → cell tree → decode
const dataCell = buildCellTreeFromHex(evmHex.replace(/^0x/, ''));
const dtd = await abiCoder.getDecodeTokenDataas(dataCell);

// dtd.name === 'UTSToken', dtd.decimals === 18n, dtd.chainConfigs.get(1n), etc.
```

### Hex ↔ cell tree conversion

These two functions bridge the EVM byte stream and the TON cell representation:

| Direction | Function | Description |
|---|---|---|
| Cell tree → hex | `buildString(cell)` | Walks the cell tree, concatenates all bit/data payloads into a continuous hex string |
| hex → cell tree | `buildCellTreeFromHex(hex)` | Splits hex into 256-bit (64 hex char) chunks, each in a cell linked by ref |

The encoded output cell tree from `get_encoded` is **not** a single BoC with ABI data — it is a linked structure where each leaf is one 32-byte EVM slot. `buildString()` flattens it to the same contiguous hex that ethers produces.

### End-to-end checklist

When wiring a new cross-chain message type:

1. Write the Solidity struct / ABI signature.
2. Encode test data with `ethers.AbiCoder.defaultAbiCoder().encode(...)`.
3. Map each field to a TON cell using the table above.
4. Register custom struct IDs in the `tuples` dictionary.
5. Call `get_encoded` / `getEncodedAsCell` and assert `buildString(result) === formatHexString(ethersHex)`.
6. For the reverse path, feed the ethers hex through `buildCellTreeFromHex` → `get_decoded` and verify field values.
7. For UTS types, use the pre-built getters once the schema matches the Solidity definition.

Run `npm test` — all encode/decode suites follow this pattern and serve as copy-paste references for new types.

## Tech stack

| Dependency | Purpose |
|---|---|
| [@ton/blueprint](https://github.com/ton-org/blueprint) | Project scaffolding, build, deploy |
| [@ton/sandbox](https://github.com/ton-org/sandbox) | Local contract testing |
| [@ton/core](https://github.com/ton-org/ton-core) | Cells, dictionaries, contract wrappers |
| [@tact-lang/compiler](https://github.com/tact-lang/tact) | Tact compilation |
| [@ton-community/func-js](https://github.com/ton-community/func-js) | FunC compilation |
| [ethers](https://docs.ethers.org/) | Reference ABI implementation for tests |

## License

See repository license file if present.
