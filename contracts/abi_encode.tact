import "./abi_shared";
import "./abi_shared_functions";

struct DynamicEncodeResult{
    data: Cell;
    size:Int;
}

fun getTupleValues(value: Cell): map<Int, Cell> {
    let tupleValues: map<Int, Cell> = emptyMap(); // Результирующий маппинг значений
    let idx = 0; // Индекс элемента кортежа
    let current: Cell? = value; // Текущая ячейка

    while (current != null) {
        let slice = current!!.asSlice(); // Преобразуем ячейку в срез
        let refsCount = slice.refs();
        if(refsCount > 0) {
            let data = beginCell().storeRef(slice.loadRef()).endCell();
            let currentTree = buildLinkedList(0, getArrayOfItems(data).items);
            tupleValues.set(idx, currentTree);
            idx += 1; // Увеличиваем индекс
            current = refsCount > 1 ? slice.loadRef() :null;
        }else{
            current = null;
        }
    }

    return tupleValues; // Возвращаем маппинг значений
}

fun padValue(value: Cell): Cell{
    let len = value.asSlice().bits();
    if(len<256){
        value = beginCell().storeSlice(value.asSlice().loadBits(len)).storeUint(0,256-len).endCell();
    }
    return value;
}

//=======================================================
/*
На выходе всегда будет дерево ячеек, в котором каждая ячейка это слот евм


На вход могут подаваться простые типы - 1 ячейка с нормализованными с помощью хелпера данными
Строка или байтсы - связный список ячеек, который в енкоде разбивается на связный список ячеек с данными по 256 бит на ячейку + в первой ячейке длина (в элементах), подаются в формате StringTail, где могут быть заполнены все биты
Массив простых типов - на вход маппинг ячеек, где в каждой ячейке нормализованный простой тип, который в енкоде разбивается на такой же список + в первой ячейке длина (в слотах)
Массив сложных типов(байтсов или строк) -  связный список ячеек, где каждая ячейка это отдельный элемент у которого по первой ссылке дерево данных сложного типа, а по второй следующий элемент сложного типа
*/
fun encode(values: map<Int, Cell>, types: map<Int, Int>, tuples: map<Int, Cell>): DynamicEncodeResult {
    let metadataCell = beginCell();
    let length = 0;
    //посчитаем количество элементов чтобы понять сколько у нас heads
    while(values.get(length) != null){
        length+=1;
    }
    let heads: map<Int, Cell> = emptyMap();
    let tails: map<Int, Cell> = emptyMap();
    let dynamicDataOffset = 32 * length; // Начальное смещение в байтах считаем по количеству голов, но позже это значение может увеличиться из-за массивов фикс длины
    let i_heads = 0;//индекс по головам
    let i_tails = 0;
    while (values.get(i_heads) != null && types.get(i_heads) != null) {
        let type = types.get(i_heads)!!;
        let baseType = getBaseType(type);     
        //let size = getSize(type);    можно тут использовать это чтобы не подсчитывать количество элементов в статическом массиве          
        let arrayModifier = getArrayModifier(type);
        let value = values.get(i_heads)!!;
        if(isSimpleType(baseType, arrayModifier)){ //simple type
            heads.set(i_heads,padValue(value));
        }else if(isStaticArray(baseType, arrayModifier)){//static array
            //т.к. мы считаем что тут нам пришло уже дерево ячеек разбитое по слотам по 256 бит и без необходимости выравнивания и конвертации, то просто посчитаем чтобы сдвинуть указатель
            let count = countFixedArray(value);
            heads.set(i_heads,value);
            dynamicDataOffset+=count*32; 
        }else if(baseType >= TUPLE){ //все которые больше этого это пользовательские типы, их надо описывать в tuples
            // Проверяем, является ли это динамическим массивом кортежей
            if (arrayModifier == DYNAMICARRAY) {
                let items = getArrayOfItems(value); // items.items = map<Int,Cell>, items.length = N
                let tupleTypes = getTupleTypes(baseType, tuples); 
                let isAllStatic = checkTupleIsAllStatic(tupleTypes, tuples);                   
                heads.set(i_heads, encodeOffset(dynamicDataOffset)); //Запишем в головах родителя offset, указывающий на начало массива структур
                // локальные "heads" для массива - cлоты:
                //   [0] => длина массива
                //   [1..n] => offsets до каждого элемента
                let arrayHeads: map<Int, Cell> = emptyMap();
                let totalSize = (items.length * 32); //начальное смещение (по количеству голов) 
                let i = 0;    
                arrayHeads.set(0, encodeOffset(items.length));// Ставим длину                                                       
                if(!isAllStatic){
                    let itemTails: map<Int, Cell> = emptyMap();                   
                    let nextItemOffset = totalSize; // здесь будем копить, куда писать данные элементов
                    foreach(k,itemCell in items.items){
                        arrayHeads.set(1 + i, encodeOffset(nextItemOffset));//Записываем offset для элемента i 
                        let tupleValues = getTupleValues(itemCell);
                        let res = encode(tupleValues, tupleTypes, tuples);
                        itemTails.set(i, res.data);// Кладём закодированную структуру в itemTails, чтобы потом добавить в общий список
                        nextItemOffset += res.size;
                        totalSize += res.size;
                        i+=1;
                    }
                    //дописываем к списку ячеек голов список ячеек хвостов
                    let tailsPlainList = prepareLinkedList(itemTails);
                    foreach(key, val in tailsPlainList){
                        arrayHeads.set(i+1,val);
                        i+=1;                
                    }
                }else{                
                    foreach(k,itemCell in items.items){ 
                        let tupleValues = getTupleValues(itemCell);
                        let res = encode(tupleValues, tupleTypes, tuples);
                        arrayHeads.set(i+1, res.data);
                        totalSize += res.size;
                        i+=1;
                    }                        
                    arrayHeads = prepareLinkedList(arrayHeads);//раскладываем элементы в нужном порядке
                }

                let dataTree = buildLinkedList(0, arrayHeads);

                // Записываем в tails «тело» массива и обновляем dynamicDataOffset
                tails.set(i_tails, dataTree);
                i_tails += 1;
                dynamicDataOffset += (totalSize+32);//+слот с длиной     
            } else if(arrayModifier == STATICARRAY){
                // Статический массив
                let tupleTypes = getTupleTypes(baseType, tuples);  
                let isAllStatic = checkTupleIsAllStatic(tupleTypes, tuples);
                if(!isAllStatic){
                    heads.set(i_heads, encodeOffset(dynamicDataOffset));
                    let items = getArrayOfItems(value); // items.items = map<Int,Cell>, items.length = N
                    let arrayHeads: map<Int, Cell> = emptyMap();
                    let itemTails: map<Int, Cell> = emptyMap();                    
                    let totalSize = (items.length * 32); //начальное смещение (по количеству голов)
                    let nextItemOffset = totalSize; // здесь будем копить, куда писать данные элементов
                    let i = 0;                  
                    foreach(k,itemCell in items.items){
                        arrayHeads.set(i, encodeOffset(nextItemOffset));//Записываем offset для элемента i 
                        let tupleValues = getTupleValues(itemCell);
                        let res = encode(tupleValues, tupleTypes, tuples);
                        itemTails.set(i, res.data);// Кладём закодированную структуру в itemTails, чтобы потом добавить в общий список
                        nextItemOffset += res.size;
                        totalSize += res.size;
                        i+=1;
                    }

                    //дописываем к списку ячеек голов список ячеек хвостов
                    let tailsPlainList = prepareLinkedList(itemTails);
                    foreach(key, val in tailsPlainList){
                        arrayHeads.set(i,val);
                        i+=1;                
                    }
                    let dataTree = buildLinkedList(0, arrayHeads);

                    tails.set(i_tails, dataTree);
                    i_tails += 1;
                    dynamicDataOffset += totalSize;  
                }else{  //static of static                      
                    let items = getArrayOfItems(value); // items.items = map<Int,Cell>, items.length = N
                    let arrayHeads: map<Int, Cell> = emptyMap();                    
                    let totalSize = (items.length * 32); //начальное смещение (по количеству голов)
                    let i = 0;                  
                    foreach(k,itemCell in items.items){ 
                        let tupleValues = getTupleValues(itemCell);
                        let res = encode(tupleValues, tupleTypes, tuples);
                        arrayHeads.set(i, res.data);
                        totalSize += res.size;
                        i+=1;
                    }
                    let dataTree = buildLinkedList(0, arrayHeads);
                    heads.set(i_heads, dataTree);
                    dynamicDataOffset += totalSize;  
                }
            }else {// Одиночный кортеж (структура)                    
                let tupleTypes = getTupleTypes(type, tuples); 
                let tupleValues = getTupleValues(value); 
                // Проверяем, есть ли в кортежных полях что-то динамическое
                let isAllStatic = checkTupleIsAllStatic(tupleTypes, tuples);

                if (isAllStatic) {
                    // Раскладываем поля inline
                    let res = encode(tupleValues, tupleTypes, tuples);
                    heads.set(i_heads, res.data);
                } else {
                    // Оставляем текущее поведение с offset и tail
                    let res = encode(tupleValues, tupleTypes, tuples);
                    heads.set(i_heads, encodeOffset(dynamicDataOffset));
                    tails.set(i_tails, res.data);
                    dynamicDataOffset += res.size;
                    i_tails += 1;
                }
            }
        }else{
            // Переменный тип (строка, массив, bytes и т.д.)
            // Записать указатель на начало динамических данных 
            heads.set(i_heads,encodeOffset(dynamicDataOffset));
            if (isDynamicSingle(baseType, arrayModifier) || isDynamicArray(baseType, arrayModifier)){
                let res = (baseType==BYTESD || baseType==STRING)?encodeStringOrBytes(value):encodeDynamicArray(value);
                //store dynamic cell
                tails.set(i_tails,res.data);
                i_tails+=1;
                dynamicDataOffset += res.size; 
            } else if (isDynamicStaticArray(baseType, arrayModifier)){
                //this is for dynamic static
                let mm: map<Int,Cell> = emptyMap();
                mm.set(0,value);
                let tt: map<Int,Int> = emptyMap();
                tt.set(0,STRING);
                let res = encode(mm,tt,emptyMap());
                tails.set(i_tails,res.data);
                i_tails+=1;
                dynamicDataOffset += res.size;  
            } else if(isDynamicDynamicArray(baseType, arrayModifier)){
                let res = encodeDynamicStringOrBytesArray(value);
                //store dynamic cell
                tails.set(i_tails,res.data);
                i_tails+=1;
                dynamicDataOffset += res.size; 
            }
        }
        i_heads+=1;            
    }
    //дописываем к списку ячеек голов список ячеек хвостов
    let tailsPlainList = prepareLinkedList(tails);
    foreach(key, val in tailsPlainList){
        heads.set(i_heads,val);
        i_heads+=1;                
    }
    let allTree = buildLinkedList(0, heads);

    return DynamicEncodeResult{data:allTree, size:dynamicDataOffset};
}

/*
     Ячейка 1 ─ Ячейка 1(2) (данные строки 1)  ─ Ячейка 1(3) (данные строки 1) 
     └──Ячейка 2  ─ Ячейка 2(2) (данные строки 2)  ─ Ячейка 2(3) (данные строки 2) 
        └── Ячейка 3 ─ Ячейка 2(2) (данные строки 3) 

        let dynamicArrayCell = beginCell()
        .storeRef(beginCell().storeUint(0x41,8).endCell())
        .storeRef(beginCell()
                    .storeRef(beginCell().storeUint(0x42,8).endCell())
                    .storeRef(
                        beginCell()
                        .storeRef(beginCell().storeUint(0x43,8).endCell())
                        .endCell())                    
                .endCell())
        .endCell();
*/

fun encodeDynamicStringOrBytesArray(arrayCell:Cell):DynamicEncodeResult{
    //сначала соберём все элементы (вторые ссылки в ячейках будут ссылками на ячейки со следующими элементами)
    let items = getArrayOfItems(arrayCell);
    let heads: map<Int, Cell> = emptyMap();
    let tails: map<Int, Cell> = emptyMap();

    let innerOffset =32*items.length;
    let i_heads =0;
    let i_d = 0;
    heads.set(i_heads,encodeOffset(items.length));//store array items count
    i_heads+=1;
    foreach(key, val in items.items){
        heads.set(i_heads,encodeOffset(innerOffset));
        let res = encodeStringOrBytes(val);
        //store dynamic cell
        tails.set(i_d,res.data);
        innerOffset+=res.size; 
        i_heads+=1;     
        i_d+=1;                     
    }
    //дописываем к списку ячеек голов список ячеек хвостов
    let tailsPlainList = prepareLinkedList(tails);
    foreach(key, val in tailsPlainList){
        heads.set(i_heads,val);
        i_heads+=1;                
    }
    let allTree = buildLinkedList(0, heads);

    return DynamicEncodeResult { data: allTree, size: innerOffset+32};
}

//dynamic array это дерево ячеек полученное в результате encode32BytesArrayMap, т.е. ровное по слотам
fun encodeDynamicArray(value:Cell):DynamicEncodeResult{
    //поскольку тут уже ожидаем дерево ячеек где каждая ячейка содержит 256 бит, то нам надо просто их сосчитать и прицепить в начале длину
    let dataSlice = value.asSlice(); 
    let dataLength: Int = dataSlice.bits();
    while (dataSlice.refs() > 0) {
        dataSlice = dataSlice.loadRef().asSlice();
        dataLength += dataSlice.bits();
    }
    let sizeInBytes = dataLength / 8;
    let ret = beginCell().storeUint(sizeInBytes / 32, 256).storeRef(value);
    return DynamicEncodeResult { data: ret.endCell(), size: sizeInBytes+32/*слоты данных + слот длины */ };
}

fun encodeStringOrBytes(value:Cell):DynamicEncodeResult{
    //проходимся по всему дереву ячеек и формируем мапу с разбитыми на слоты ячейками. 
    //если в текущей ячейке недостаточно битов до полного слота, то берём их из следующей ячейки
    //если следующей ячейки нет, то дописываем нулями
    let temp: map<Int, Cell> = emptyMap();
    let tempMapIndex = 1; //потом в 0-й мы положим длину в байтах
    let dataLengthInBits= 0;

    let dataSlice: Slice? = value.asSlice(); 
    let bitsBuffer:Slice?=null;
        
    while(dataSlice != null){
        let ts = dataSlice!!;
        dataLengthInBits+=ts.bits();            
        while(ts.bits()>0){               
            let c = beginCell();              
            if(bitsBuffer!=null && ts.bits()>0){
                let dataBits = ts.bits();
                let bufBits = bitsBuffer!!.bits();
                if(dataBits>=256){
                    c = c.storeSlice(bitsBuffer!!).storeSlice(ts.loadBits(256-bufBits));                        
                }else{//если последняя ячейка, то надо добить нулями
                    let dat = ts.loadBits(dataBits); 
                    let zeroBitsCount = 256 - dataBits - bufBits;                          
                    if(dataBits%2>0){//но если количество битов не чётное, то надо добавить 1 бит единицу
                        c = c.storeSlice(bitsBuffer!!).storeSlice(dat).storeUint(1,1).storeUint(0, zeroBitsCount-1);
                    }else{
                        c = c.storeSlice(bitsBuffer!!).storeSlice(dat).storeUint(0, zeroBitsCount);                                   
                    }
                }
                bitsBuffer = null;
            }else{
                if(ts.bits()>=256){
                    c = c.storeSlice(ts.loadBits(256));                    
                }else{
                    if(ts.refs()==0){//если последняя ячейка, то надо добить нулями
                        let dataBits = ts.bits();
                        let dat = ts.loadBits(dataBits); 
                        let zeroBitsCount = 256 - dataBits;                          
                        if(dataBits%2>0){//но если количество битов не чётное, то надо добавить 1 бит единицу
                            c = c.storeSlice(dat).storeUint(1,1).storeUint(0, zeroBitsCount-1);
                        }else{
                            c = c.storeSlice(dat).storeUint(0, zeroBitsCount);                                   
                        }
                    }else{//если не последняя, то пишем биты в буфер
                        bitsBuffer = ts.loadBits(ts.bits());
                    }                        
                }
            }
            temp.set(tempMapIndex,c.endCell());              
            tempMapIndex+=1;                
        }
        dataSlice = ts.refs()>0?ts.loadRef().asSlice():null;
    }
    //теперь в самое начало вставим длину в байтах 
    //дополним её до полных байт если надо
    if(dataLengthInBits%8>0){
        dataLengthInBits+=(8-dataLengthInBits%8);
    }
    temp.set(0, beginCell().storeUint(dataLengthInBits/8, 256).endCell());  

    let notFullSlotBits = dataLengthInBits % 256;
    let zerosCount = (notFullSlotBits > 0) ? 256 - notFullSlotBits : 0;
    let totalBits = dataLengthInBits + zerosCount;
    let sizeInBytes = totalBits / 8;

    return DynamicEncodeResult { data: buildLinkedList(0,temp), size: sizeInBytes+32/*слоты данных + слот длины */ };
}

//эта функция должна пройтись по всем ячейкам и добавить подъячейки если они есть
fun prepareLinkedList(dataMap: map<Int, Cell>): map<Int, Cell> {
    let temp: map<Int, Cell> = emptyMap();
    let tempMapIndex = 0;
    foreach(key, value in dataMap){
       if(value.asSlice().refs()==0){//ссылок нет, просто добавим ячейку
           temp.set(tempMapIndex, beginCell().storeSlice(value.asSlice().loadBits(value.asSlice().bits())).endCell());
           tempMapIndex+=1;                
       }else{
           //ссылки есть, идём вглубь и добавляем все
           let current: Cell? = value;
           while(current!=null){
               let data = current!!.asSlice();
               temp.set(tempMapIndex, beginCell().storeSlice(data.loadBits(data.bits())).endCell());
               current = data.refs()>0?data.loadRef():null;
               tempMapIndex+=1;
           }
       }
    }
    return temp;
}
//т.к. у нас дерево ячеек где каждая ячейка это слот на 256 бит, то просто считаем количество ячеек
fun countFixedArray(value:Cell):Int{
    let s = value.asSlice();
    let length = 1;
    while (s.refs()>0) {
        s = s.loadRef().asSlice();            
        length+=1;
    }
    return length;
}

fun encodeOffset(offset:Int): Cell{
    return beginCell().storeUint(offset,256).endCell();
}
