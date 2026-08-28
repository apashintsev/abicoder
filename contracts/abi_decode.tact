import "./abi_shared";
import "./abi_shared_functions";

struct RestoredArray{
    rootItem: Cell;
    nextCell: Cell?;
}

struct DecodeResult{
    items: map<Int, Cell>;
    nextCell: Cell?;
}

fun getBaseTypeSize(flags: Int): Int {
    return (flags & BASE_TYPE_SIZE_MASK) >> BASE_TYPE_SIZE_SHIFT;
}

fun decode(data: Cell, types: map<Int, Int>, tuples: map<Int, Cell>): DecodeResult {
    let decodedValues: map<Int, Cell> = emptyMap();
    let cc: Cell? = data;
    let decodedIndex = 0;
    let tails: map<Int, Int> = emptyMap();
    let tailsIndex=0;
    //количество типов совпадает с количеством голов, поэтому пройдёмся по ним
    foreach(i_heads, type in types){
        let baseType = getBaseType(type);   
        let arrayModifier = getArrayModifier(type);     
        if(isSimpleType(baseType, arrayModifier) || isStaticArray(baseType, arrayModifier)){//если это простой тип или статический массив простых типов, то мы можем его просто раздекодить
            if(isSimpleType(baseType, arrayModifier)){
                let s = cc!!.asSlice();
                let typeSize = getBaseTypeSize(type);
                let value = decodeFixed(s, baseType, typeSize);
                decodedValues.set(decodedIndex, value);
                if(s.refs()>0){
                    cc=s.loadRef();                       
                }
            }else{//если это статический массив, то просто заберём нужное количество ячеек
                let arraySize = getArraySize(type);
                let res = decodeStaticArray(cc!!, arraySize);
                decodedValues.set(decodedIndex, res.rootItem);
                cc=res.nextCell;
            }  
        }else if(baseType >= TUPLE && (arrayModifier == SINGLE || arrayModifier == STATICARRAY)){
            let subTypes = getTupleTypes(baseType, tuples);
            let isAllStatic = checkTupleIsAllStatic(subTypes, tuples);
            if(isAllStatic){
                if(arrayModifier == SINGLE){
                    let subDecoded = decode(cc!!, subTypes, tuples);
                    let tupleCell = createTupleCell(0, subDecoded.items);
                    decodedValues.set(decodedIndex, tupleCell);
                    cc = subDecoded.nextCell;
                }else{//arrayModifier == STATICARRAY
                    let arraySize = getArraySize(type); 
                    let items: map<Int, Cell> = emptyMap();
                    let i = 0;  
                    while (i < arraySize && cc != null) {
                        let subDecoded = decode(cc!!, subTypes, tuples);
                        let tupleCell = createTupleCell(0, subDecoded.items);
                        items.set(i, beginCell().storeRef(tupleCell).endCell());
                        cc = subDecoded.nextCell;
                        i += 1;
                    }
                    let arrayCell = buildLinkedList(0, items);                    
                    decodedValues.set(decodedIndex, arrayCell);
                }
            }else{
                tails.set(tailsIndex,decodedIndex);
                tailsIndex+=1;
                let s = cc!!.asSlice();
                if(s.refs()>0){
                    cc=s.loadRef();
                }
            }
        }else{
            //если это сложный тип и его хвост в конце, то отложим его на потом, временно положив его индекс в темп
            tails.set(tailsIndex,decodedIndex);
            tailsIndex+=1;
            let s = cc!!.asSlice();
            if(s.refs()>0){
                cc=s.loadRef();
            }
        }     
        decodedIndex+=1;             
    }

    //теперь проходимся по динамикам
    foreach(key, decodedIdx in tails){
        let type = types.get(decodedIdx)!!; 
        let baseType = getBaseType(type);   
        let arrayModifier = getArrayModifier(type);             
        if(isDynamicSingle(baseType,arrayModifier)){
            let decoded = decodeStringOrBytes(cc!!);
            decodedValues.set(decodedIdx, decoded.rootItem);
            cc=decoded.nextCell;
        }
        else if(isDynamicArray(baseType,arrayModifier)){
            let s = cc!!.asSlice();      
            let length = s.loadUint(256);
            let decoded = decodeStaticArray(s.loadRef(), length);
            decodedValues.set(decodedIdx, decoded.rootItem);
            cc=decoded.nextCell;
        }            
        else if(isDynamicDynamicArray(baseType,arrayModifier)){
            let decoded =  decodeDynamicArrayOfDynamic(cc!!);
            decodedValues.set(decodedIdx, decoded.rootItem);
            cc=decoded.nextCell;
        } else if (baseType >= TUPLE) {
            let subTypes = getTupleTypes(baseType, tuples);
            let isAllStatic = checkTupleIsAllStatic(subTypes, tuples);                
            if(arrayModifier == SINGLE){
                let subDecoded = decode(cc!!, subTypes, tuples);
                let tupleCell = createTupleCell(0, subDecoded.items);
                decodedValues.set(decodedIdx, tupleCell);
                cc = subDecoded.nextCell;   
            } else {
                let s = cc!!.asSlice();
                let length = arrayModifier == DYNAMICARRAY ? s.loadUint(256) : getArraySize(type);
                let currentCell: Cell? = cc;
                let i = 0;
                let items: map<Int, Cell> = emptyMap();// Мапа для декодированных элементов массива
                let skipCount = length;
                if(arrayModifier == DYNAMICARRAY){
                    skipCount+=1;
                } 
                if(!isAllStatic){
                    while (i < skipCount && currentCell != null) { //пропускаем ячейки со смещениями + ячейку с длиной (если надо)
                        let slice = currentCell!!.asSlice();
                        currentCell = slice.refs() > 0 ? slice.loadRef() : null;
                        i += 1;
                    }                    
                }
                i = 0;
                while (i < length && currentCell != null) {
                    let subDecoded = decode(currentCell!!, subTypes, tuples);
                    let elementCell = createTupleCell(0, subDecoded.items);
                    items.set(i, beginCell().storeRef(elementCell).endCell());
                    currentCell = subDecoded.nextCell;
                    i += 1;
                }
                let arrayCell = buildLinkedList(0, items);
                decodedValues.set(decodedIdx, arrayCell);
                cc=currentCell;
            }
        }
    }

    return DecodeResult{items:decodedValues, nextCell:cc};
}

// Декодирование простых типов
fun decodeFixed(slice: Slice, baseType:Int, typeSize:Int): Cell {
    if (baseType == UINT || baseType == INT) {
        slice.skipBits(256 - typeSize); // Пропускаем typeSize бит
        let value = slice.loadUint(typeSize);
        return beginCell().storeUint(value, typeSize).endCell();
    } else if (baseType == ADDRESS) { //можно объединить, но тогда надо указывать всегда 96 бит в размере адреса
        slice.skipBits(96); // Пропускаем 96 бит
        let addrVal = slice.loadUint(160);
        return beginCell().storeUint(addrVal, 160).endCell();
    } else if(baseType == BYTESF){
        let bytes = slice.loadUint(8 * typeSize);
        return beginCell().storeUint(bytes, 8* typeSize).endCell();
    }
    let boolVal = slice.loadUint(256);
    let boolValue = (boolVal != 0);
    return beginCell().storeBool(boolValue).endCell();
}

//функция,обратная эенкоду массива
fun decodeStaticArray(root:Cell, arrayLength:Int):RestoredArray{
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
    let totalItemsRead = 0;
    let currentCell: Cell? = root;
    let temp: map<Int, Int> = emptyMap();
    while (totalItemsRead < arrayLength && currentCell!=null) {      
        let s = currentCell!!.asSlice();   
        temp.set(totalItemsRead, s.loadUint(256));
        totalItemsRead+=1;
        // Переходим к следующей ячейке
        currentCell = s.refs() > 0?s.loadRef():null;
    }
    return RestoredArray{rootItem:encode32BytesArrayMap(temp),nextCell:currentCell};
}

// Декодирование строк и байтов, так же и динамических массивов простых типов
fun decodeStringOrBytes(cell:Cell): RestoredArray {
    //первый элемент тут длина массива, поэтому его надо пропустить и вернуть только данные
    //причём если это строка или байты, то длина в байтах
    let s = cell.asSlice(); 
    let length = s.loadUint(256);
    let lengthInSlots = length/32 +1;

    let totalBitsToRead = length * 8; // сколько битов надо прочитать вообще
    let bitsRead = 0; //сколько уже прочитали
    //определяем сколько ячеек далее нужно считать
    /*
    [Ячейка 1]
        ├── Данные:
        │   └── V1 до 1023 бит
        └── Ссылка на:
            └── [Ячейка 2]
                ├── Данные:
                │   └── V2 до 1023 бит
                └── Ссылка на:
                    └── [Ячейка 3]
                        └── Данные:
                            └── V3 до 1023 бит                            
    */
    let totalItemsRead = 0;
    let currentCell:Cell? = s.loadRef();
    let temp: map<Int, Cell> = emptyMap();
    let bytesReaded = 0;
    while (totalItemsRead < lengthInSlots && currentCell!=null && totalBitsToRead - bitsRead > 0) { 
        s = currentCell!!.asSlice();
        //тут в последней ячейке могут быть лишние нули, которые будут трактоваться как пробелы
        let bitsAvailable = s.bits();
        let bitsToRead = min(bitsAvailable, totalBitsToRead - bitsRead);  
        let readed = beginCell().storeSlice(s.loadBits(bitsToRead)).endCell();
        temp.set(totalItemsRead, readed);
        totalItemsRead+=1;
        bitsRead += bitsToRead;
        // Переходим к следующей ячейке
        currentCell = s.refs() > 0?s.loadRef():null;
    }
    return RestoredArray{rootItem:buildLinkedList(0,temp),nextCell:currentCell};
}

// Декодирование динамических массивов динамических типов
fun decodeDynamicArrayOfDynamic(cell:Cell): RestoredArray {
    //у динамиков тут идёт сначала количество элементов в массивах (байтах или строках)
    //затем идут смещения до каждого массива
    let currentCell:Cell? = cell;
    let s = currentCell!!.asSlice();
    let length = s.loadUint(256);
    //теперь пропускаем нужное количество смещений и ставим указатель на ячейку начала первого массива
    let i = 0;
    while(i<=length && currentCell != null){
        currentCell=currentCell!!.asSlice().loadRef();
        i+=1;
    }
    //теперь вычитываем элементы каждого сохраняя их в темп
    let elements: map<Int, Cell> = emptyMap();
    i = 0;
    while(i<length && currentCell != null){
        let decoded = decodeStringOrBytes(currentCell!!);
        elements.set(i, decoded.rootItem);          
        currentCell = decoded.nextCell;
        i+=1;
    }
    // Упаковываем элементы в ячейку
    return RestoredArray{rootItem: buildLinkedList(0,elements),nextCell:currentCell};
}
//=======================================================
fun createTupleCell(index: Int, dataMap: map<Int, Cell>):Cell {
    if(dataMap.get(index) == null){
        return beginCell().endCell();
    }
    let rootCell = beginCell().storeRef(dataMap.get(index)!!);
    if(dataMap.get(index + 1) != null){
        rootCell = rootCell.storeRef(createTupleCell(index+1, dataMap));
    }
    return rootCell.endCell();
}   
