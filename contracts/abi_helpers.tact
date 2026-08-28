
//это для отладки
fun encode32BytesArrayMapPrint(value:Cell){
    let s = value.asSlice();
   // dump(s);
    while (s.refs()>0) {
        s = s.loadRef().asSlice();            
       // dump(s);
    }
}

//на входе ячейка с 160 битами (20 байтами) ЕТН адреса
fun encodeAddress(value:Cell):Cell{
    let addrVal = value.asSlice().loadUint(160);
    return beginCell().storeUint(0,96).storeUint(addrVal,160).endCell();
}

//на входе TON-овский true/false
fun encodeBool(value:Bool):Cell{
    return beginCell().storeUint(value?1:0,256).endCell();
}

//на входе число, это для интов и bytes32
fun encodeSlot(value:Int):Cell{
    return beginCell().storeUint(value,256).endCell();
}

    //helper для принта для дебага
    /*fun printRecursive(c: Cell){
        let stack: map<Int as uint16, Cell> = emptyMap();
        let stackLength: Int = 0; 

        let slices: map<Int as uint16, Cell> = emptyMap();
        let index: Int = 0;
        stack.set(stackLength, c);      
        stackLength += 1;               
        while(stackLength>0){
            let lastItem: Cell = stack.get(stackLength - 1)!!;
            stack.set(stackLength - 1, null); 
            stackLength -= 1;          
            let sWithRefs: Slice = lastItem.beginParse();   
            if(!sWithRefs.dataEmpty()){      
                let s: Slice = sWithRefs.preloadBits(sWithRefs.bits());
                slices.set(index,s.asCell());
                index+=1;
            }            
            let refsCount: Int = sWithRefs.refs();
            let refCells: map<Int, Cell> = emptyMap();
            let refCellIndex: Int = 0;
            repeat (refsCount) {
                let refCell: Cell = sWithRefs.loadRef();
                refCells.set(refCellIndex, refCell);
                refCellIndex+=1;
            }
            repeat (refsCount) {
                let refCell: Cell = refCells.get(refCellIndex - 1)!!;
                refCellIndex-=1;
                stack.set(stackLength, refCell); 
                stackLength += 1;               
            }
        }

        foreach(key, value in slices){
            dump(value.asSlice());
        }
    }*/
