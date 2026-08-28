import { beginCell, Cell, Dictionary } from "@ton/core";
import { ARRAY_MODIFIER_MASK, ARRAY_MODIFIER_SHIFT, ARRAY_SIZE_MASK, ARRAY_SIZE_SHIFT, BASE_TYPE_MASK, BASE_TYPE_SIZE_MASK, BASE_TYPE_SIZE_SHIFT, BOOL, buildLinkedList, BYTESD, BYTESF, DYNAMICARRAY, SINGLE, STATICARRAY, STRING, UINT } from "./utils";

export class TonEncoder {
    private valuesTon: Dictionary<bigint, Cell>;
    private typesTon: Dictionary<bigint, bigint>;
    private tuples: Dictionary<bigint, Cell>;
    private index: bigint;

    public readonly BYTES: bigint;
    public readonly UINT256: bigint;
    public readonly UINT8: bigint;
    public readonly UINT64: bigint;
    public readonly BYTES1: bigint;
    public readonly BYTES32: bigint;
    public readonly BYTES32ARRAYS2: bigint;
    public readonly BOOL: bigint;
    public readonly UINT256ARRAYD: bigint;
    public readonly STRING: bigint;


    constructor() {
        this.valuesTon = Dictionary.empty();
        this.typesTon = Dictionary.empty();
        this.tuples = Dictionary.empty();
        this.index = 0n;

        this.BYTES = this.createType(BYTESD, 0n, SINGLE, 0n);
        this.UINT256 = this.createType(UINT, 256n, SINGLE, 0n);
        this.UINT256ARRAYD = this.createType(UINT, 256n, DYNAMICARRAY, 0n);
        this.UINT8 = this.createType(UINT, 8n, SINGLE, 0n);
        this.UINT64 = this.createType(UINT, 64n, SINGLE, 0n);
        this.BYTES1 = this.createType(BYTESF, 1n, SINGLE, 0n);
        this.BYTES32 = this.createType(BYTESF, 32n, SINGLE, 0n);
        this.BYTES32ARRAYS2 = this.createType(BYTESF, 32n, STATICARRAY, 2n);
        this.BOOL = this.createType(BOOL, 0n, SINGLE, 0n);
        this.STRING = this.createType(STRING, 0n, SINGLE, 0n);
    }

    addValue(value: Cell, type: bigint) {
        this.valuesTon.set(this.index, value);
        this.typesTon.set(this.index, type);
        this.index++;
    }

    addTuple(tuple: bigint, types: bigint[]):Cell {
        const tupleDescription = this.createTupleDescription(types);
        this.tuples.set(tuple, tupleDescription);
        return tupleDescription;
    }

    addType(type: bigint) {
        this.typesTon.set(this.index, type);
        this.index++;
    }

    createTupleDescription(items: bigint[]): Cell {
        const cellArray: Cell[] = [];

        for (const value of items) {
            const cell = beginCell().storeUint(value, 32).endCell();
            cellArray.push(beginCell().storeRef(cell).endCell());
        }

        return buildLinkedList(0, cellArray);
    }

    get values() {
        return this.valuesTon;
    }

    get types() {
        return this.typesTon;
    }

    get tuplesData() {
        return this.tuples;
    }

    createType(baseType: bigint, baseTypeSize: bigint, arrayModifier: bigint, arraySize: bigint): bigint {
        return (
            (baseType & BASE_TYPE_MASK) |
            ((baseTypeSize & 0x1ffn) << BASE_TYPE_SIZE_SHIFT) |
            ((arrayModifier & 0x3n) << ARRAY_MODIFIER_SHIFT) |
            ((arraySize & 0x1fffn) << ARRAY_SIZE_SHIFT)
        );
    }

    getBaseType(flags: bigint): bigint {
        return flags & BASE_TYPE_MASK;
    }

    getBaseTypeSize(flags: bigint): bigint {
        return (flags & BASE_TYPE_SIZE_MASK) >> BASE_TYPE_SIZE_SHIFT;
    }

    getArrayModifier(flags: bigint): bigint {
        return (flags & ARRAY_MODIFIER_MASK) >> ARRAY_MODIFIER_SHIFT;
    }

    getArraySize(flags: bigint): bigint {
        return (flags & ARRAY_SIZE_MASK) >> ARRAY_SIZE_SHIFT;
    }
}
