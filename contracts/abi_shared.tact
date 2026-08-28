// Базовые типы
const UINT: Int = 1;
const INT: Int = 2;
const BYTESF: Int = 3;
const ADDRESS: Int = 4;
const BOOL: Int = 5;
const STRING: Int = 6;
const BYTESD: Int = 7;
const TUPLE: Int = 8; // 8, 9, 10 пользовательские типы которые юзер должен описывать

// Модификаторы массива
const SINGLE: Int = 0;
const STATICARRAY: Int = 1;
const DYNAMICARRAY: Int = 2;

// Маски
const BASE_TYPE_MASK: Int = 0xFF;            // 8 бит для BaseType
const BASE_TYPE_SIZE_MASK: Int = 0x1FF00;   // 9 бит для BaseTypeSize
const ARRAY_MODIFIER_MASK: Int = 0x60000;   // 2 бита для ArrayModifier
const ARRAY_SIZE_MASK: Int = 0x7FFF80000;   // 13 бит для ArraySize

// Сдвиги
const BASE_TYPE_SIZE_SHIFT: Int = 8;         // Сдвиг для BaseTypeSize
const ARRAY_MODIFIER_SHIFT: Int = 17;       // Сдвиг для ArrayModifier
const ARRAY_SIZE_SHIFT: Int = 19;           // Сдвиг для ArraySize

struct DynamicArrayItems{
    items: map<Int, Cell>;
    length:Int;
}

struct NextItem{
    currentItem:Cell;
    nextItem:Cell?;
}