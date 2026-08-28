import "./abi_shared";

fun getBaseType(flags: Int): Int {
    return flags & BASE_TYPE_MASK;
}

fun getArraySize(flags: Int): Int {
    return (flags & ARRAY_SIZE_MASK) >> ARRAY_SIZE_SHIFT;
}

fun getArrayModifier(flags: Int): Int {
    return (flags & ARRAY_MODIFIER_MASK) >> ARRAY_MODIFIER_SHIFT;
}

fun isSimpleType(baseType: Int, arrayModifier: Int): Bool {
    return baseType <= BOOL && arrayModifier == SINGLE;
}

fun isStaticArray(baseType: Int, arrayModifier: Int): Bool {
    return baseType <= BOOL && arrayModifier == STATICARRAY;
}

fun isDynamicArray(baseType: Int, arrayModifier: Int): Bool {
    return baseType <= BOOL && arrayModifier == DYNAMICARRAY;
}

fun isDynamicSingle(baseType: Int, arrayModifier: Int): Bool {
    return (baseType == STRING || baseType == BYTESD) && arrayModifier == SINGLE;
}

fun isDynamicStaticArray(baseType: Int, arrayModifier: Int): Bool {
    return (baseType == STRING || baseType == BYTESD) && arrayModifier == STATICARRAY;
}

fun isDynamicDynamicArray(baseType: Int, arrayModifier: Int): Bool {
    return (baseType == STRING || baseType == BYTESD) && arrayModifier == DYNAMICARRAY;
}

//возможно это только в декоде
fun getTupleTypes(type: Int, tuples: map<Int, Cell>): map<Int, Int> {
    let types: map<Int, Int> = emptyMap(); // Результирующий маппинг типов
    let cell = tuples.get(type); // Получаем ячейку с подтипами для данного кортежа

    if (cell != null) {
        let idx = 0; // Индекс элемента кортежа
        let current: Cell? = cell; // Текущая ячейка в связном списке

        while (current != null) {
            let slice = current!!.asSlice(); // Преобразуем ячейку в срез
            let refsCount = slice.refs();
            if(refsCount > 0) {
                let typeInner = slice.loadRef().asSlice().loadUint(32); // Загружаем тип элемента (8 бит)
                types.set(idx, typeInner); // Добавляем тип в маппинг
                idx += 1; // Увеличиваем индекс
                current = refsCount > 1 ? slice.loadRef() :null;
            }else{
                current = null;
            }
        }
    }

    return types; // Возвращаем маппинг типов
}

fun checkTupleIsAllStatic(tupleTypes: map<Int,Int>, tuples: map<Int, Cell>):Bool{
    let result = true;
    foreach(k, t in tupleTypes){
        let baseType = getBaseType(t);               
        let arrayModifier = getArrayModifier(t);
        if(baseType>=TUPLE){
            let subTypes = getTupleTypes(baseType, tuples);
            result = result && checkTupleIsAllStatic(subTypes, tuples) && arrayModifier!=DYNAMICARRAY;
        }else{
            result = result && (isSimpleType(baseType, arrayModifier) || isStaticArray(baseType,arrayModifier));                
        }
    }
    return result;
}

//конвертирует мапу ячеек в связный список ячеек
fun buildLinkedList(index: Int, dataMap: map<Int, Cell>): Cell {
    if(dataMap.get(index) == null){
        return beginCell().endCell();
    }
    let currentCell = dataMap.get(index)!!;
    if (dataMap.get(index + 1) != null) {
        let nextCell = buildLinkedList(index + 1, dataMap);
        return beginCell().storeSlice(currentCell.asSlice()).storeRef(nextCell).endCell();
    } else {
        // Последний элемент списка
        return currentCell;
    }
}

//конвертит мапу-массив в дерево ячеек, это хелпер для преобразования тактовского мапа интов в дерево ячеек для енкода
fun encode32BytesArrayMap(m: map<Int,Int>): Cell{
    let temp: map<Int, Cell> = emptyMap();
    let tempMapIndex = 0;
    foreach(key, value in m){
        temp.set(tempMapIndex, beginCell().storeUint(value, 256).endCell());
        tempMapIndex+=1;
    }
    return buildLinkedList(0,temp);
    /*
    [Ячейка 1]
        ├── Данные:
        │   └── V1 (256 бит)
        └── Ссылка на:
            └── [Ячейка 2]
                ├── Данные:
                │   └── V2 (256 бит)
                └── Ссылка на:
                    └── [Ячейка 3]
                        └── Данные:
                            └── V3 (256 бит)
                        
    */
}

//получает следующий элемент (который по второй ссылке, если второй ссылки нет то вернёт null)
fun getNextItemCell(value:Cell):NextItem{
    let s = value.asSlice();
    let refs = s.refs();
    let curr = s.loadRef();
    let next = refs>1?s.loadRef():null;
    return NextItem{currentItem:curr, nextItem:next};
}

//эта функция раскладывает дерево на мапу с ячейками где каждый элемент мапы соответствует отдельному элементу массива
fun getArrayOfItems(value:Cell):DynamicArrayItems{
    let array: map<Int, Cell> = emptyMap();
    let idx = 0;
    let n = getNextItemCell(value);
    array.set(idx,n.currentItem);
    idx+=1;
    while(n.nextItem!=null){
        n = getNextItemCell(n.nextItem!!);
        array.set(idx,n.currentItem);
        idx+=1;
    }
    return DynamicArrayItems{items:array,length:idx};
}