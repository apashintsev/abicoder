import { beginCell, Cell, Slice } from '@ton/core';

export function buildString(cell: Cell) {
    let stack = new Map<number, Cell>();
    let stackLength = 0;

    let slices = new Map<number, Cell>();
    let index = 0;

    // Добавляем исходную ячейку в стек для обработки в цикле
    stack.set(stackLength, cell);
    stackLength += 1;
    let result = '';
    while (stackLength > 0) {
        let lastItem = stack.get(stackLength - 1);
        stack.delete(stackLength - 1);
        stackLength -= 1;

        let sWithRefs = lastItem!.asSlice();

        if (sWithRefs.remainingBits > 0) {
            let s = sWithRefs.preloadBits(sWithRefs.remainingBits);
            result += s;
            // Сохраняем слайс с данными только (без ссылок)
            // slices.set(index, beginCell().storeSlice(s.toString()).endCell());
            index += 1;
        }

        let refsCount = sWithRefs.remainingRefs;
        let refCells = new Map();
        let refCellIndex = 0;

        for (let i = 0; i < refsCount; i++) {
            let refCell = sWithRefs.loadRef();
            refCells.set(refCellIndex, refCell);
            refCellIndex += 1;
        }

        // Добавляем refCells в стек в обратном порядке для поддержания правильного порядка обработки
        for (let i = refsCount - 1; i >= 0; i--) {
            let refCell = refCells.get(i);
            stack.set(stackLength, refCell);
            stackLength += 1;
        }
    }

    return result;
}

export function formatHexString(input: string) {
    // Удаление пробелов, переносов строк и других символов, оставляя только содержимое
    return input.replace(/\s+/g, '').replace(/0x/gi, '').toUpperCase();
}

/**
 * helper function to convert bytes array to hex string
 */
export function bytesToHex(byteArray: number[]): string {
    return byteArray
        .map((byte) => {
            return byte.toString(16).padStart(2, '0');
        })
        .join('');
}

//ABI CODER CONSTANTS
// Базовые типы
export const UINT = 1n;
export const INT = 2n;
export const BYTESF = 3n;
export const ADDRESS = 4n;
export const BOOL = 5n;
export const STRING = 6n;
export const BYTESD = 7n;
export const TUPLE = 8n; // 8, 9, 10 пользовательские типы которые юзер должен описывать

// Модификаторы массива
export const SINGLE = 0n;
export const STATICARRAY = 1n;
export const DYNAMICARRAY = 2n;

// Маски и сдвиги
export const BASE_TYPE_MASK = 0xffn; // Маска для базового типа
export const BASE_TYPE_SIZE_MASK = 0x1ff00n; // Маска для размера базового типа
export const ARRAY_MODIFIER_MASK = 0x60000n; // Маска для модификатора массива
export const ARRAY_SIZE_MASK = 0x7fff80000n; // Маска для размера массива

export const BASE_TYPE_SIZE_SHIFT = 8n; // Сдвиг для размера базового типа
export const ARRAY_MODIFIER_SHIFT = 17n; // Сдвиг для модификатора массива
export const ARRAY_SIZE_SHIFT = 19n; // Сдвиг для размера массива

export function createType(baseType: bigint, baseTypeSize: bigint, arrayModifier: bigint, arraySize: bigint): bigint {
    return (
        (baseType & BASE_TYPE_MASK) |
        ((baseTypeSize & 0x1ffn) << BASE_TYPE_SIZE_SHIFT) |
        ((arrayModifier & 0x3n) << ARRAY_MODIFIER_SHIFT) |
        ((arraySize & 0x1fffn) << ARRAY_SIZE_SHIFT)
    );
}

export function getBaseType(flags: bigint): bigint {
    return flags & BASE_TYPE_MASK;
}

export function getBaseTypeSize(flags: bigint): bigint {
    return (flags & BASE_TYPE_SIZE_MASK) >> BASE_TYPE_SIZE_SHIFT;
}

export function getArrayModifier(flags: bigint): bigint {
    return (flags & ARRAY_MODIFIER_MASK) >> ARRAY_MODIFIER_SHIFT;
}

export function getArraySize(flags: bigint): bigint {
    return (flags & ARRAY_SIZE_MASK) >> ARRAY_SIZE_SHIFT;
}

/**
 * Builds a linked list of `Cell` objects from an array of cells.
 * Each cell contains data and a reference to the next cell, forming a linked structure.
 *
 * @param {number} index - The current index in the data array.
 * @param {Cell[]} dataArray - The array of cells to be linked.
 * @returns {Cell} - The head of the linked list as a `Cell` object.
 */
export function buildLinkedList(index: number, dataArray: Cell[]): Cell {
    if (index >= dataArray.length) {
        // If the index is out of bounds, return an empty cell
        return beginCell().endCell();
    }
    const currentCell = dataArray[index];

    if (index + 1 < dataArray.length) {
        // Recursively build the next cell in the list
        const nextCell = buildLinkedList(index + 1, dataArray);
        return beginCell()
            .storeSlice(currentCell.asSlice()) // Store current cell's data
            .storeRef(nextCell) // Reference to the next cell
            .endCell();
    } else {
        // Last element in the list, return the current cell
        return currentCell;
    }
}

/**
 * Encodes an array of 32-byte (256-bit) `bigint` values into a `Cell` linked list.
 * Each value is stored in its own cell, and cells are linked together.
 *
 * @param {bigint[]} items - The array of 256-bit bigint values to encode.
 * @returns {Cell} - The resulting `Cell` object containing the linked list of values.
 */
export function encode32BytesArrayToCell(items: bigint[]): Cell {
    const cellArray: Cell[] = [];

    for (const value of items) {
        const cell = beginCell()
            .storeUint(value, 256) // Store the 256-bit value
            .endCell();
        cellArray.push(cell);
    }

    return buildLinkedList(0, cellArray);
}

export function decodeCellTreeTo32BytesArray(root: Cell): bigint[] {
    const result: bigint[] = [];

    let currentCell: Cell | null = root;

    while (currentCell !== null) {
        const slice: Slice = currentCell.beginParse();
        const value = slice.loadUintBig(256);
        result.push(value);
        if (slice.remainingRefs > 0) {
            currentCell = slice.loadRef();
        } else {
            currentCell = null;
        }
    }

    return result;
}

export function splitStringToCellTree(str: string): Cell {
    const buffer = Buffer.from(str, 'utf-8');
    return buildCellFromBuffer(buffer);
}

export function buildCellFromBuffer(buffer: Buffer): Cell {
    const maxBitsPerCell = 1023;
    const overheadBits = 5; // Оценка накладных битов для хранения метаданных ячейки
    const maxDataBitsPerCell = maxBitsPerCell - overheadBits;
    const maxBytesPerCell = Math.floor(maxDataBitsPerCell / 8);

    if (buffer.length <= maxBytesPerCell) {
        // Все данные помещаются в одну ячейку
        return beginCell().storeBuffer(buffer).endCell();
    } else {
        // Разбиваем буфер и создаем ссылки на следующие ячейки
        const currentBuffer = buffer.subarray(0, maxBytesPerCell);
        const restBuffer = buffer.subarray(maxBytesPerCell);
        const nextCell = buildCellFromBuffer(restBuffer);
        return beginCell().storeBuffer(currentBuffer).storeRef(nextCell).endCell();
    }
}

/**
 * Преобразует hex-строку в дерево ячеек, где каждая ячейка хранит до 256 бит.
 * Оставшиеся биты идут в следующую ячейку по референсу и т.д.
 *
 * @param hexStr - входные данные в hex (без префикса 0x или с ним — не критично)
 * @returns Cell - корневая ячейка (связанное дерево)
 */
export function buildCellTreeFromHex(hexStr: string): Cell {
    // Удалим возможный "0x" префикс
    if (hexStr.startsWith('0x')) {
        hexStr = hexStr.slice(2);
    }

    // Если пустая строка => возвращаем пустую ячейку
    if (hexStr.length === 0) {
        return beginCell().endCell();
    }

    // Сколько символов нужно на 256 бит?
    // 256 бит = 32 байта = 64 hex-символа
    const CHUNK_HEX_LEN = 64;

    // Если строка короче или равна 64 символам, значит всё влезает в одну ячейку
    if (hexStr.length <= CHUNK_HEX_LEN) {
        // Размер данных в битах = длина hex / 2 (байты) * 8
        const bits = hexStr.length * 4;
        const valueBigInt = BigInt('0x' + hexStr);

        return beginCell()
            .storeUint(valueBigInt, bits) // bits может быть любым до 256
            .endCell();
    }

    // Иначе берём первые 64 символа => это 256 бит
    const chunkHex = hexStr.slice(0, CHUNK_HEX_LEN);
    const remainderHex = hexStr.slice(CHUNK_HEX_LEN);

    // Парсим chunk в BigInt
    const chunkValue = BigInt('0x' + chunkHex);

    // Рекурсивно строим ячейку из оставшихся данных
    const remainderCell = buildCellTreeFromHex(remainderHex);

    // В первую ячейку кладём 256 бит + ссылку на «хвост»
    return beginCell().storeUint(chunkValue, 256).storeRef(remainderCell).endCell();
}

export function buildCellTreeFromStringArray(arr: string[]): Cell {
    return buildCellTreeFromCellArray(arr.map((x) => splitStringToCellTree(x)));
}

// Функция для построения дерева из массива ячеек
export function buildCellTreeFromCellArray(cells: Cell[]) {
    if (!cells || cells.length === 0) {
        // Если массив пуст, возвращаем пустую ячейку
        return beginCell().endCell();
    }

    const firstCell = cells[0];

    if (cells.length === 1) {
        // Если только одна ячейка, строим корневую ячейку с двумя ссылками:
        // Первая ссылка на первую ячейку, вторая ссылка пустая
        return beginCell().storeRef(firstCell).storeRef(beginCell().endCell()).endCell();
    } else {
        // Если больше одной ячейки, строим вторую ссылку рекурсивно
        const restCells = cells.slice(1);
        const secondRefCell = buildNestedCellStructure(restCells);

        return beginCell().storeRef(firstCell).storeRef(secondRefCell).endCell();
    }
}

// Рекурсивная функция для построения вложенной структуры
export function buildNestedCellStructure(cells: Cell[]): Cell {
    if (cells.length === 0) {
        return beginCell().endCell();
    }

    const firstCell = cells[0];

    if (cells.length === 1) {
        // Если последняя ячейка, возвращаем ячейку с одной ссылкой
        return beginCell().storeRef(firstCell).endCell();
    } else {
        // Иначе строим рекурсивно следующую ячейку
        const restCells = cells.slice(1);
        const nextCell = buildNestedCellStructure(restCells);

        return beginCell().storeRef(firstCell).storeRef(nextCell).endCell();
    }
}

/**
 * Сравнивает два дерева ячеек (Cell) на полную идентичность:
 * - Одинаковое количество бит, одинаковые значения бит;
 * - Одинаковое количество ссылок;
 * - Рекурсивно одинаковые ссылки (в том же порядке).
 *
 * @param a Корневая ячейка первого дерева
 * @param b Корневая ячейка второго дерева
 * @returns true, если деревья совпадают полностью, иначе false
 */
export function areCellTreesEqual(a: Cell, b: Cell): boolean {
    if (a.asSlice().loadBits(a.bits.length).toString() !== b.asSlice().loadBits(b.bits.length).toString()) {
        console.log(a.asSlice().loadBits(a.bits.length));
        console.log(b.asSlice().loadBits(b.bits.length));
        return false;
    }
    if (a.refs.length !== b.refs.length) {
        return false;
    }
    for (let i = 0; i < a.refs.length; i++) {
        const areEqual = areCellTreesEqual(a.refs[i], b.refs[i]);
        if (!areEqual) {
            return false;
        }
    }
    return true;
}


export function boolCell(value: boolean): Cell {
    return beginCell()
        .storeUint(value ? 1 : 0, 256)
        .endCell();
}
export function uintCell(value: bigint, bits: number = 256): Cell {
    return beginCell().storeUint(value, bits).endCell();
}
export function addressCell(value: bigint): Cell {
    return beginCell().storeUint(0, 96).storeUint(value, 160).endCell();
}

export function bytesCell(bytes: Uint8Array): Cell {
    return beginCell().storeBuffer(Buffer.from(bytes)).endCell();
}
// Функция для создания tupleCell
export function createTupleCell(values: any[]) {
    if (values.length === 0) {
        throw new Error('Values array cannot be empty.');
    }

    const rootCell = beginCell();

    if (values.length === 1) {
        // Если только один элемент, сохраняем его как ссылку
        rootCell.storeRef(values[0] instanceof Cell ? values[0] : beginCell().storeUint(values[0], 256).endCell());
    } else {
        // Если больше одного элемента, первый сохраняем напрямую
        rootCell.storeRef(values[0] instanceof Cell ? values[0] : beginCell().storeUint(values[0], 256).endCell());

        // Оставшиеся элементы формируют вложенные ячейки
        rootCell.storeRef(
            createTupleCell(values.slice(1)), // Рекурсивный вызов для оставшихся элементов
        );
    }

    return rootCell.endCell();
}

export function createTupleDescription(items: bigint[]): Cell {
    const cellArray: Cell[] = [];

    for (const value of items) {
        const cell = beginCell().storeUint(value, 32).endCell();
        cellArray.push(beginCell().storeRef(cell).endCell());
    }

    return buildLinkedList(0, cellArray);
}
