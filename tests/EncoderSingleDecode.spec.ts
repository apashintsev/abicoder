import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { address, beginCell, Cell, Dictionary, toNano } from '@ton/core';
import { EncoderSingle } from '../wrappers/EncoderSingle';
import '@ton/test-utils';
import { ethers } from 'ethers';
import {
    areCellTreesEqual,
    buildCellTreeFromCellArray,
    buildCellTreeFromHex,
    buildString,
    bytesToHex,
    createType,
    decodeCellTreeTo32BytesArray,
    encode32BytesArrayToCell,
    formatHexString,
    getBaseType,
    getBaseTypeSize,
    getArrayModifier,
    SINGLE,
    STATICARRAY,
    DYNAMICARRAY,
    ADDRESS,
    UINT,
    BYTESD,
    BOOL,
    STRING,
    getArraySize,
    BYTESF,
    TUPLE,
    uintCell,
    addressCell,
    createTupleDescription,
    createTupleCell,
    boolCell,
} from './utils';
import { TonEncoder } from './TonEncoder';

describe('EncoderSingle', () => {
    let blockchain: Blockchain;
    let deployer: SandboxContract<TreasuryContract>;
    let encoderSingle: SandboxContract<EncoderSingle>;

    beforeEach(async () => {
        blockchain = await Blockchain.create();

        encoderSingle = blockchain.openContract(await EncoderSingle.fromInit());

        deployer = await blockchain.treasury('deployer');

        const deployResult = await encoderSingle.send(
            deployer.getSender(),
            { value: toNano('0.05') },
            { $$type: 'Deploy', queryId: 0n },
        );

        expect(deployResult.transactions).toHaveTransaction({
            from: deployer.address,
            to: encoderSingle.address,
            deploy: true,
            success: true,
        });
    });

    it('should deploy', async () => {
        // the check is done inside beforeEach
        // blockchain and encoderSingle are ready to use
    });

    it('should correct create types', async () => {
        // Тест 1: Одиночный uint256
        const uint256 = createType(UINT, 256n, SINGLE, 0n);
        expect(getBaseType(uint256)).toEqual(UINT);
        expect(getBaseTypeSize(uint256)).toEqual(256n);
        expect(getArrayModifier(uint256)).toEqual(SINGLE);
        const uint256C = await encoderSingle.getViewCreateType(UINT, 256n, SINGLE, 0n);
        expect(await encoderSingle.getViewBaseType(uint256C)).toEqual(UINT);
        expect(await encoderSingle.getViewBaseTypeSize(uint256C)).toEqual(256n);
        expect(await encoderSingle.getViewArrayModifier(uint256C)).toEqual(SINGLE);
        // Тест 2: Массив uint8[] (динамический)
        const uint8Array = createType(UINT, 8n, DYNAMICARRAY, 0n);
        expect(getBaseType(uint8Array)).toEqual(UINT);
        expect(getBaseTypeSize(uint8Array)).toEqual(8n);
        expect(getArrayModifier(uint8Array)).toEqual(DYNAMICARRAY);
        const uint8ArrayC = await encoderSingle.getViewCreateType(UINT, 8n, DYNAMICARRAY, 0n);
        expect(await encoderSingle.getViewBaseType(uint8ArrayC)).toEqual(UINT);
        expect(await encoderSingle.getViewBaseTypeSize(uint8ArrayC)).toEqual(8n);
        expect(await encoderSingle.getViewArrayModifier(uint8ArrayC)).toEqual(DYNAMICARRAY);

        // Тест 3: Адрес (единичный)
        const address = createType(ADDRESS, 0n, SINGLE, 0n);
        expect(getBaseType(address)).toEqual(ADDRESS);
        expect(getBaseTypeSize(address)).toEqual(0n);
        expect(getArrayModifier(address)).toEqual(SINGLE);
        const addressC = await encoderSingle.getViewCreateType(ADDRESS, 0n, SINGLE, 0n);
        expect(await encoderSingle.getViewBaseType(addressC)).toEqual(ADDRESS);
        expect(await encoderSingle.getViewBaseTypeSize(addressC)).toEqual(0n);
        expect(await encoderSingle.getViewArrayModifier(addressC)).toEqual(SINGLE);

        // Тест 4: Массив строк (статический, размер 5)
        const stringArray = createType(STRING, 0n, STATICARRAY, 5n);
        expect(getBaseType(stringArray)).toEqual(STRING);
        expect(getBaseTypeSize(stringArray)).toEqual(0n);
        expect(getArraySize(stringArray)).toEqual(5n);
        expect(getArrayModifier(stringArray)).toEqual(STATICARRAY);
        const stringArrayC = await encoderSingle.getViewCreateType(STRING, 0n, STATICARRAY, 5n);
        expect(await encoderSingle.getViewBaseType(stringArrayC)).toEqual(STRING);
        expect(await encoderSingle.getViewBaseTypeSize(stringArrayC)).toEqual(0n);
        expect(await encoderSingle.getViewArraySize(stringArrayC)).toEqual(5n);
        expect(await encoderSingle.getViewArrayModifier(stringArrayC)).toEqual(STATICARRAY);

        // Тест 5: Байты фиксированной длины (32 байта)
        const bytes32 = createType(BYTESF, 32n, SINGLE, 0n);
        expect(getBaseType(bytes32)).toEqual(BYTESF);
        expect(getBaseTypeSize(bytes32)).toEqual(32n);
        expect(getArrayModifier(bytes32)).toEqual(SINGLE);
        const bytes32C = await encoderSingle.getViewCreateType(BYTESF, 32n, SINGLE, 0n);
        expect(await encoderSingle.getViewBaseType(bytes32C)).toEqual(BYTESF);
        expect(await encoderSingle.getViewBaseTypeSize(bytes32C)).toEqual(32n);
        expect(await encoderSingle.getViewArrayModifier(bytes32C)).toEqual(SINGLE);

        // Тест 6: Динамический массив адресов
        const addressArray = createType(ADDRESS, 0n, DYNAMICARRAY, 0n);
        expect(getBaseType(addressArray)).toEqual(ADDRESS);
        expect(getBaseTypeSize(addressArray)).toEqual(0n);
        expect(getArrayModifier(addressArray)).toEqual(DYNAMICARRAY);
        const addressArrayC = await encoderSingle.getViewCreateType(ADDRESS, 0n, DYNAMICARRAY, 0n);
        expect(await encoderSingle.getViewBaseType(addressArrayC)).toEqual(ADDRESS);
        expect(await encoderSingle.getViewBaseTypeSize(addressArrayC)).toEqual(0n);
        expect(await encoderSingle.getViewArrayModifier(addressArrayC)).toEqual(DYNAMICARRAY);

        // Тест 7: Статический массив uint16 (размер 10)
        const uint16Array = createType(UINT, 16n, STATICARRAY, 10n);
        expect(getBaseType(uint16Array)).toEqual(UINT);
        expect(getBaseTypeSize(uint16Array)).toEqual(16n);
        expect(getArraySize(uint16Array)).toEqual(10n);
        expect(getArrayModifier(uint16Array)).toEqual(STATICARRAY);
        const uint16ArrayC = await encoderSingle.getViewCreateType(UINT, 16n, STATICARRAY, 10n);
        expect(await encoderSingle.getViewBaseType(uint16ArrayC)).toEqual(UINT);
        expect(await encoderSingle.getViewBaseTypeSize(uint16ArrayC)).toEqual(16n);
        expect(await encoderSingle.getViewArrayModifier(uint16ArrayC)).toEqual(STATICARRAY);
        expect(await encoderSingle.getViewArraySize(uint16ArrayC)).toEqual(10n);

        // Тест 8: Динамический массив байтов
        const dynamicBytes = createType(BYTESD, 0n, DYNAMICARRAY, 0n);
        expect(getBaseType(dynamicBytes)).toEqual(BYTESD);
        expect(getBaseTypeSize(dynamicBytes)).toEqual(0n);
        expect(getArrayModifier(dynamicBytes)).toEqual(DYNAMICARRAY);
        const dynamicBytesC = await encoderSingle.getViewCreateType(BYTESD, 0n, DYNAMICARRAY, 0n);
        expect(await encoderSingle.getViewBaseType(dynamicBytesC)).toEqual(BYTESD);
        expect(await encoderSingle.getViewBaseTypeSize(dynamicBytesC)).toEqual(0n);
        expect(await encoderSingle.getViewArrayModifier(dynamicBytesC)).toEqual(DYNAMICARRAY);

        // Тест 9: Кортеж (единичный тип)
        const tuple = createType(TUPLE, 0n, SINGLE, 0n);
        expect(getBaseType(tuple)).toEqual(TUPLE);
        expect(getBaseTypeSize(tuple)).toEqual(0n);
        expect(getArrayModifier(tuple)).toEqual(SINGLE);
        const tupleC = await encoderSingle.getViewCreateType(TUPLE, 0n, SINGLE, 0n);
        expect(await encoderSingle.getViewBaseType(tupleC)).toEqual(TUPLE);
        expect(await encoderSingle.getViewBaseTypeSize(tupleC)).toEqual(0n);
        expect(await encoderSingle.getViewArrayModifier(tupleC)).toEqual(SINGLE);

        // Тест 10: Статический массив bool (размер 3)
        const boolArray = createType(BOOL, 0n, STATICARRAY, 3n);
        expect(getBaseType(boolArray)).toEqual(BOOL);
        expect(getBaseTypeSize(boolArray)).toEqual(0n);
        expect(getArrayModifier(boolArray)).toEqual(STATICARRAY);
        expect(getArraySize(boolArray)).toEqual(3n);
        const boolArrayC = await encoderSingle.getViewCreateType(BOOL, 0n, STATICARRAY, 3n);
        expect(await encoderSingle.getViewBaseType(boolArrayC)).toEqual(BOOL);
        expect(await encoderSingle.getViewBaseTypeSize(boolArrayC)).toEqual(0n);
        expect(await encoderSingle.getViewArraySize(boolArrayC)).toEqual(3n);
        expect(await encoderSingle.getViewArrayModifier(boolArrayC)).toEqual(STATICARRAY);
    });

    //====================
    it('should decode simple types', async () => {
        const types = ['uint256', 'address', 'string'];
        const values = [42, '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', 'Hello world!'];
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);
        //console.log({ encodedData });
        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));

        //console.log({ ct });
        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        const UINT256_TYPE = createType(UINT, 256n, SINGLE, 0n);
        const ADDRESS_TYPE = createType(ADDRESS, 0n, SINGLE, 0n);
        const STRING_TYPE = createType(STRING, 0n, SINGLE, 0n);

        typesTon.set(0n, UINT256_TYPE);
        typesTon.set(1n, ADDRESS_TYPE);
        typesTon.set(2n, STRING_TYPE);

        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);

        //console.log(decoded);
        expect(decoded.get(0n)?.asSlice().loadUint(256)).toEqual(42);
        expect(decoded.get(1n)?.asSlice().loadUintBig(160)).toEqual(0x742d35cc6634c0532925a3b844bc454e4438f44en);
        const last = decoded.get(2n)?.asSlice();
        expect(last!.loadBuffer(last!.remainingBits / 8).toString('utf-8')).toEqual('Hello world!');
    });
    it('should decode dynamic array of strings', async () => {
        const stringArray = ['A', 'B', 'C'];
        const types = ['uint256', 'string[]', 'string'];
        const values = [42, stringArray, 'Hello world!'];
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);
        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));

        //console.log({encodedData})
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typles: Dictionary<bigint, Cell> = Dictionary.empty();

        typesTon.set(0n, createType(UINT, 256n, SINGLE, 0n));
        //valuesTon.set(1n, dynamicArrayCell);
        typesTon.set(1n, createType(STRING, 0n, DYNAMICARRAY, 0n));
        const messageBytes = bytesToHex(Array.from(ethers.toUtf8Bytes('Hello world!')));
        //console.log({messageBytes})
        //valuesTon.set(2n, beginCell().storeBuffer(Buffer.from(messageBytes, 'hex')).endCell());
        typesTon.set(2n, createType(STRING, 0n, SINGLE, 0n));
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typles);
        //console.log({ decoded });
        expect(decoded.get(0n)?.asSlice().loadUint(256)).toEqual(42);
        let arr = decoded.get(1n);
        let item1 = arr!.asSlice();
        let item2 = item1!.loadRef().asSlice();
        let item3 = item2!.loadRef().asSlice();
        expect(item1.loadStringTail()).toEqual(stringArray[0]);
        expect(item2.loadStringTail()).toEqual(stringArray[1]);
        expect(item3.loadStringTail()).toEqual(stringArray[2]);

        expect(decoded.get(2n)?.asSlice().loadStringTail()).toEqual('Hello world!');
    });
    it('should decode struct', async () => {
        /*    
        struct ChainConfig {
            uint256 minGasLimit;
            uint256 decimals;
            uint256 size;  
        }

        struct ChainConfigUpdate {
            uint256 allowedChainIds;
            ChainConfig chainConfigs; 
        }
        */
        // Определяем структуру типов
        const types = [
            'uint256', // allowedChainId
            'tuple(uint256, uint256, uint256)', // ChainConfig (minGasLimit, decimals, size)
        ];

        // Определяем значения
        const values = [
            5, // allowedChainId = 5
            [2, 3, 4], // ChainConfig (minGasLimit = 2, decimals = 3, size = 4)
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        console.log('Encoded Data:', encodedData);
        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));

        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const TYPLE = 21n;
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const typleDescription = createTupleDescription([UINT256, UINT256, UINT256]);
        //console.log({ typleDescription });

        typlesTon.set(TYPLE, typleDescription);

        typesTon.set(0n, UINT256);
        typesTon.set(1n, TYPLE);

        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });

        expect(decoded.get(0n)?.asSlice().loadUint(256)).toEqual(5);
        let arr = decoded.get(1n)!.asSlice();
        let item1 = arr!.loadRef().asSlice();
        let item2 = arr!.loadRef().asSlice();
        let item2Value = item2!.loadRef().asSlice();
        let item3 = item2!.loadRef().asSlice().loadRef().asSlice();
        expect(item1.loadUint(256)).toEqual(2);
        expect(item2Value.loadUint(256)).toEqual(3);
        expect(item3.loadUint(256)).toEqual(4);
    });
    it('should decode struct with nested tuple', async () => {
        /*    
        struct NestedConfig {
            uint64  gasPrice;
            uint32  blockLimit;
        }

        struct ConfigUpdate {
            uint256 chainId;
            NestedConfig nestedConfig; 
        }
        */
        // Определяем структуру типов
        const types = [
            'uint256', // chainId
            'tuple(uint256, uint256)', // NestedConfig (gasPrice, blockLimit)
        ];

        // Определяем значения
        const values = [
            42, // chainId
            [1000, 2000], // NestedConfig (gasPrice = 1000, blockLimit = 2000)
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);
        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const TYPLE = 22n;
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const typleDescription = createTupleDescription([UINT256, UINT256]);
        console.log({ typleDescription });

        typlesTon.set(TYPLE, typleDescription);

        typesTon.set(0n, UINT256);
        typesTon.set(1n, TYPLE);

        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });
        expect(decoded.get(0n)?.asSlice().loadUint(256)).toEqual(42);
        let arr = decoded.get(1n)!.asSlice();
        let item1 = arr!.loadRef().asSlice();
        let item2 = arr!.loadRef().asSlice();
        let item2Value = item2!.loadRef().asSlice();
        expect(item1.loadUint(256)).toEqual(1000);
        expect(item2Value.loadUint(256)).toEqual(2000);
    });
    it('should decode struct with dynamic array', async () => {
        /*    
        struct ArrayConfig {
            uint256 chainId;
            uint256[] limits;
        }
        */
        // Определяем структуру типов
        const types = [
            'uint256', // chainId
            'uint256[]', // limits (динамический массив)
        ];

        // Определяем значения
        const values = [
            8, // chainId
            [7, 6, 5], // limits
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        typesTon.set(0n, UINT256);
        typesTon.set(1n, UINT256_ARRAY);

        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });

        expect(decoded.get(0n)?.asSlice().loadUint(256)).toEqual(8);
        let arr = decoded.get(1n);
        let item1 = arr!.asSlice();
        let item2 = item1!.loadRef().asSlice();
        let item3 = item2!.loadRef().asSlice();
        expect(item1.loadUint(256)).toEqual(7);
        expect(item2.loadUint(256)).toEqual(6);
        expect(item3.loadUint(256)).toEqual(5);
    });
    it('should decode struct with fixed array', async () => {
        /*    
    struct ArrayConfig {
        uint256 chainId;
        uint256[3] limits;
    }
    */
        // Определяем структуру типов
        const types = [
            'uint256', // chainId
            'uint256[3]', // limits (массив фиксированной длины)
        ];

        // Определяем значения
        const values = [
            8, // chainId
            [7, 6, 5], // limits
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_FIXED_ARRAY = createType(UINT, 256n, STATICARRAY, 3n);

        // Устанавливаем значения и типы
        typesTon.set(0n, UINT256);
        typesTon.set(1n, UINT256_FIXED_ARRAY);

        // Кодируем данные
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });
        expect(decoded.get(0n)?.asSlice().loadUint(256)).toEqual(8);
        let arr = decoded.get(1n);
        let item1 = arr!.asSlice();
        let item2 = item1!.loadRef().asSlice();
        let item3 = item2!.loadRef().asSlice();
        expect(item1.loadUint(256)).toEqual(7);
        expect(item2.loadUint(256)).toEqual(6);
        expect(item3.loadUint(256)).toEqual(5);
    });
    it('should decode tuple with tuple with static correctly', async () => {
        /*    
    struct NestedConfig {
        uint256 nestedId;
    }

    struct OuterConfig {
        uint256 mainId;
        NestedConfig nestedConfig;
    }
    */
        // Определяем структуру типов
        const types = [
            'tuple(uint256, tuple(uint256))', // OuterConfig
        ];

        // Определяем значения
        const values = [
            [42, [9]], // OuterConfig: mainId = 42, NestedConfig = {nestedId = 9}
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256]);
        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);

        // Описание структуры OuterConfig
        const OUTER_CONFIG_TYPE = 23n;
        const outerConfigDescription = createTupleDescription([UINT256, NESTED_CONFIG_TYPE]);
        typlesTon.set(OUTER_CONFIG_TYPE, outerConfigDescription);

        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });
        //В первой ячейке у нас раздекожена структура, у которой в первой ссылке первый элемент, а во второй следующий
        let tuple = decoded.get(0n)?.asSlice();
        let first = tuple?.loadRef().asSlice();
        let second = tuple?.loadRef().asSlice();
        //Поскольку второй элемент тоже структура, то у неё в первой ссылке первый элемент
        let secondFirst = second?.loadRef().asSlice().loadRef().asSlice();
        expect(first?.loadUint(256)).toEqual(42);
        expect(secondFirst?.loadUint(256)).toEqual(9);
    });
    it('should decode nested struct correctly', async () => {
        /*    
        struct NestedConfig {
            uint256 nestedId;
            uint256[] nestedValues;
        }

        struct OuterConfig {
            uint256 mainId;
            NestedConfig nestedConfig;
        }
        */
        // Определяем структуру типов
        const types = [
            'tuple(uint256, tuple(uint256, uint256[]))', // OuterConfig
        ];

        // Определяем значения
        const values = [
            [42, [9, [8, 7, 6]]], // OuterConfig: mainId = 42, NestedConfig = {nestedId = 9, nestedValues = [8, 7, 6]}
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);
        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);

        // Описание структуры OuterConfig
        const OUTER_CONFIG_TYPE = 23n;
        const outerConfigDescription = createTupleDescription([UINT256, NESTED_CONFIG_TYPE]);
        typlesTon.set(OUTER_CONFIG_TYPE, outerConfigDescription);

        // Кодируем NestedConfig
        const nestedArrayCell = encode32BytesArrayToCell([8n, 7n, 6n]);
        const nestedConfigCell = createTupleCell([
            uintCell(9n), // nestedId
            nestedArrayCell, // nestedValues
        ]);

        // Кодируем OuterConfig
        const outerConfigCell = createTupleCell([
            uintCell(42n), // mainId
            nestedConfigCell, // nestedConfig
        ]);

        // Устанавливаем значения и типы
        /*valuesTon.set(0n, outerConfigCell); */
        console.log({ outerConfigCell });

        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });

        //В первой ячейке у нас раздекожена структура, у которой в первой ссылке первый элемент, а во второй следующий
        let tuple = decoded.get(0n)?.asSlice();
        let first = tuple?.loadRef().asSlice();
        let second = tuple?.loadRef().asSlice().loadRef().asSlice();
        //Поскольку второй элемент тоже структура, то у неё в первой ссылке первый элемент
        let secondFirst = second?.loadRef().asSlice();
        let secondSecond = second?.loadRef().asSlice();
        expect(first?.loadUint(256)).toEqual(42);
        expect(secondFirst?.loadUint(256)).toEqual(9);
        expect(secondSecond?.loadRef().asSlice().loadUint(256)).toEqual(8);
    });
    it('should decode struct with dynamic array of nested structs', async () => {
        /*    
        struct NestedConfig {
            uint256 nestedId;
            uint256[] nestedValues;
        }

        struct OuterConfig {
            uint256 mainId;
            NestedConfig[] nestedConfigs; 
        }
        */
        // Определяем структуру типов
        const types = [
            'tuple(uint256, tuple(uint256, uint256[])[])', // OuterConfig
        ];

        // Определяем значения
        const values = [
            [
                42, // mainId
                [
                    [9, [8, 7, 6]], // NestedConfig #1
                    [12, [11, 10]], // NestedConfig #2
                ],
            ],
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);

        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);
        const NESTED_CONFIG_ARRAY = createType(NESTED_CONFIG_TYPE, 0n, DYNAMICARRAY, 0n);
        // Описание структуры OuterConfig
        const OUTER_CONFIG_TYPE = 23n;
        const outerConfigDescription = createTupleDescription([UINT256, NESTED_CONFIG_ARRAY]);
        typlesTon.set(OUTER_CONFIG_TYPE, outerConfigDescription);

        // Кодируем NestedConfig1
        const nestedArrayCell1 = encode32BytesArrayToCell([8n, 7n, 6n]);
        const nestedConfigCell1 = createTupleCell([
            uintCell(9n), // nestedId
            nestedArrayCell1, // nestedValues
        ]);

        // Кодируем NestedConfig2
        const nestedArrayCell2 = encode32BytesArrayToCell([11n, 10n]);
        const nestedConfigCell2 = createTupleCell([
            uintCell(12n), // nestedId
            nestedArrayCell2, // nestedValues
        ]);

        // Кодируем массив NestedConfig
        const nestedConfigsArray = buildCellTreeFromCellArray([nestedConfigCell1, nestedConfigCell2]);

        // Кодируем OuterConfig
        const outerConfigCell = createTupleCell([
            uintCell(42n), // mainId
            nestedConfigsArray, // nestedConfigs
        ]);
        console.log({ outerConfigCell });

        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });

        // Проверяем результат
        //В первой ячейке у нас раздекожена структура, у которой в первой ссылке первый элемент, а во второй следующий
        let tuple = decoded.get(0n)?.asSlice();
        let first = tuple?.loadRef().asSlice(); //mainId
        expect(first?.loadUint(256)).toEqual(42);
        let second = tuple?.loadRef().asSlice().loadRef().asSlice();
        //Поскольку второй элемент тоже структура, то у неё в первой ссылке первый элемент
        let secondFirst = second?.loadRef().asSlice();
        let secondFirstFirst = secondFirst?.loadRef().asSlice(); // nestedId
        expect(secondFirstFirst!.loadUint(256)).toEqual(9);
        let secondFirstSecond = secondFirst?.loadRef().asSlice(); //nestedValues
        expect(decodeCellTreeTo32BytesArray(secondFirstSecond!.loadRef())).toEqual([8n, 7n, 6n]);

        let secondSecond = second?.loadRef().asSlice();
        let secondSecondFirst = secondSecond?.loadRef().asSlice();
        let secondSecondSecond = secondSecondFirst?.loadRef().asSlice(); // nestedId
        expect(secondSecondSecond?.loadUint(256)).toEqual(12);
        let secondSecondSecondSecond = secondSecondFirst?.loadRef().asSlice(); //nestedValues
        expect(decodeCellTreeTo32BytesArray(secondSecondSecondSecond!.loadRef())).toEqual([11n, 10n]);
    });
    it('should decode struct with 2 dynamic array of nested structs', async () => {
        /*    
        struct NestedConfig {
            uint256 nestedId;
            uint256[] nestedValues;
        }

        struct OuterConfig {
            uint256 mainId;
            NestedConfig[] nestedConfigs; 
            NestedConfig[] nestedConfigs2; 
        }
        */
        // Определяем структуру типов
        const types = [
            'tuple(uint256, tuple(uint256, uint256[])[], tuple(uint256, uint256[])[])', // OuterConfig
        ];

        // Определяем значения
        const values = [
            [
                42, // mainId
                [
                    [9, [8, 7, 6]], // NestedConfig #1
                    [12, [11, 10]], // NestedConfig #2
                ],
                [
                    [1, [2, 3, 4]], // NestedConfig #1
                    [5, [6, 7]], // NestedConfig #2
                ],
            ],
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);

        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);
        const NESTED_CONFIG_ARRAY = createType(NESTED_CONFIG_TYPE, 0n, DYNAMICARRAY, 0n);
        //console.log({ NESTED_CONFIG_ARRAY });
        // Описание структуры OuterConfig
        const OUTER_CONFIG_TYPE = 23n;
        const outerConfigDescription = createTupleDescription([UINT256, NESTED_CONFIG_ARRAY, NESTED_CONFIG_ARRAY]);
        typlesTon.set(OUTER_CONFIG_TYPE, outerConfigDescription);

        // Кодируем NestedConfig1
        const nestedArrayCell1 = encode32BytesArrayToCell([8n, 7n, 6n]);
        const nestedConfigCell1 = createTupleCell([
            uintCell(9n), // nestedId
            nestedArrayCell1, // nestedValues
        ]);

        // Кодируем NestedConfig2
        const nestedArrayCell2 = encode32BytesArrayToCell([11n, 10n]);
        const nestedConfigCell2 = createTupleCell([
            uintCell(12n), // nestedId
            nestedArrayCell2, // nestedValues
        ]);

        // Кодируем массив NestedConfig
        const nestedConfigsArray = buildCellTreeFromCellArray([nestedConfigCell1, nestedConfigCell2]);
        //кодируем второй
        // Кодируем NestedConfig1
        const nestedArrayCell21 = encode32BytesArrayToCell([2n, 3n, 4n]);
        const nestedConfigCell21 = createTupleCell([
            uintCell(1n), // nestedId
            nestedArrayCell21, // nestedValues
        ]);

        // Кодируем NestedConfig2
        const nestedArrayCell22 = encode32BytesArrayToCell([6n, 7n]);
        const nestedConfigCell22 = createTupleCell([
            uintCell(5n), // nestedId
            nestedArrayCell22, // nestedValues
        ]);

        // Кодируем массив NestedConfig
        const nestedConfigsArray2 = buildCellTreeFromCellArray([nestedConfigCell21, nestedConfigCell22]);
        // Кодируем OuterConfig
        const outerConfigCell = createTupleCell([
            uintCell(42n), // mainId
            nestedConfigsArray, // nestedConfigs
            nestedConfigsArray2, // nestedConfigs
        ]);
        console.log({ outerConfigCell });
        // Устанавливаем типы
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });
        expect(areCellTreesEqual(outerConfigCell, decoded.get(0n)!)).toBeTruthy();
    });
    it('should decode struct with static array of nested structs with static array', async () => {
        /*    
        struct NestedConfig {
            uint256 nestedId;
            uint256[] nestedValues;
        }

        struct OuterConfig {
            uint256 mainId;
            NestedConfig[] nestedConfigs; 
        }
        */
        // Определяем структуру типов
        const types = [
            'tuple(uint256, tuple(uint256, uint256[2])[2])', // OuterConfig
        ];

        // Определяем значения
        const values = [
            [
                42, // mainId
                [
                    [9, [8, 7]], // NestedConfig #1
                    [12, [11, 10]], // NestedConfig #2
                ],
            ],
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, STATICARRAY, 2n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);
        //console.log({nestedConfigDescription})
        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);
        const NESTED_CONFIG_ARRAY = createType(NESTED_CONFIG_TYPE, 0n, STATICARRAY, 2n);
        // Описание структуры OuterConfig
        const OUTER_CONFIG_TYPE = 23n;
        const outerConfigDescription = createTupleDescription([UINT256, NESTED_CONFIG_ARRAY]);
        typlesTon.set(OUTER_CONFIG_TYPE, outerConfigDescription);

        // Кодируем NestedConfig1
        const nestedArrayCell1 = encode32BytesArrayToCell([8n, 7n]);
        const nestedConfigCell1 = createTupleCell([
            uintCell(9n), // nestedId
            nestedArrayCell1, // nestedValues
        ]);

        // Кодируем NestedConfig2
        const nestedArrayCell2 = encode32BytesArrayToCell([11n, 10n]);
        const nestedConfigCell2 = createTupleCell([
            uintCell(12n), // nestedId
            nestedArrayCell2, // nestedValues
        ]);

        // Кодируем массив NestedConfig
        const nestedConfigsArray = buildCellTreeFromCellArray([nestedConfigCell1, nestedConfigCell2]);

        // Кодируем OuterConfig
        const outerConfigCell = createTupleCell([
            uintCell(42n), // mainId
            nestedConfigsArray, // nestedConfigs
        ]);

        // Устанавливаем значения и типы
        console.log(outerConfigCell);
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });

        // Проверяем результат
        expect(areCellTreesEqual(outerConfigCell, decoded.get(0n)!)).toBeTruthy();
    });
    it('should decode struct with static array of nested structs with dynamic array', async () => {
        /*    
        struct NestedConfig {
            uint256 nestedId;
            uint256[] nestedValues;
        }

        struct OuterConfig {
            uint256 mainId;
            NestedConfig[2] nestedConfigs; 
        }
        */
        // Определяем структуру типов
        const types = [
            'tuple(uint256, tuple(uint256, uint256[])[2])', // OuterConfig
        ];

        // Определяем значения
        const values = [
            [
                42, // mainId
                [
                    [9, [8, 7, 6]], // NestedConfig #1
                    [12, [11, 10]], // NestedConfig #2
                ],
            ],
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);

        //console.log({nestedConfigDescription})
        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);
        const NESTED_CONFIG_ARRAY = createType(NESTED_CONFIG_TYPE, 0n, STATICARRAY, 2n);
        //console.log({ NESTED_CONFIG_ARRAY });
        // Описание структуры OuterConfig
        const OUTER_CONFIG_TYPE = 23n;
        const outerConfigDescription = createTupleDescription([UINT256, NESTED_CONFIG_ARRAY]);
        typlesTon.set(OUTER_CONFIG_TYPE, outerConfigDescription);

        // Кодируем NestedConfig1
        const nestedArrayCell1 = encode32BytesArrayToCell([8n, 7n, 6n]);
        const nestedConfigCell1 = createTupleCell([
            uintCell(9n), // nestedId
            nestedArrayCell1, // nestedValues
        ]);

        // Кодируем NestedConfig2
        const nestedArrayCell2 = encode32BytesArrayToCell([11n, 10n]);
        const nestedConfigCell2 = createTupleCell([
            uintCell(12n), // nestedId
            nestedArrayCell2, // nestedValues
        ]);

        // Кодируем массив NestedConfig
        const nestedConfigsArray = buildCellTreeFromCellArray([nestedConfigCell1, nestedConfigCell2]);

        // Кодируем OuterConfig
        const outerConfigCell = createTupleCell([
            uintCell(42n), // mainId
            nestedConfigsArray, // nestedConfigs
        ]);

        // Устанавливаем значения и типы
        console.log({ outerConfigCell });
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });

        // Проверяем результат
        expect(areCellTreesEqual(outerConfigCell, decoded.get(0n)!)).toBeTruthy();
    });
    it('should decode struct with dynamic array of nested structs with static array', async () => {
        /*    
        struct NestedConfig {
            uint256 nestedId;
            uint256[] nestedValues;
        }

        struct OuterConfig {
            uint256 mainId;
            NestedConfig[] nestedConfigs; 
        }
        */
        // Определяем структуру типов
        const types = [
            'tuple(uint256, tuple(uint256, uint256[2])[])', // OuterConfig
        ];

        // Определяем значения
        const values = [
            [
                42, // mainId
                [
                    [9, [8, 7]], // NestedConfig #1
                    [12, [11, 10]], // NestedConfig #2
                ],
            ],
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, STATICARRAY, 2n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);

        //console.log({nestedConfigDescription})
        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);
        const NESTED_CONFIG_ARRAY = createType(NESTED_CONFIG_TYPE, 0n, DYNAMICARRAY, 0n);
        //console.log({ NESTED_CONFIG_ARRAY });
        // Описание структуры OuterConfig
        const OUTER_CONFIG_TYPE = 23n;
        const outerConfigDescription = createTupleDescription([UINT256, NESTED_CONFIG_ARRAY]);
        typlesTon.set(OUTER_CONFIG_TYPE, outerConfigDescription);

        // Кодируем NestedConfig1
        const nestedArrayCell1 = encode32BytesArrayToCell([8n, 7n]);
        const nestedConfigCell1 = createTupleCell([
            uintCell(9n), // nestedId
            nestedArrayCell1, // nestedValues
        ]);

        // Кодируем NestedConfig2
        const nestedArrayCell2 = encode32BytesArrayToCell([11n, 10n]);
        const nestedConfigCell2 = createTupleCell([
            uintCell(12n), // nestedId
            nestedArrayCell2, // nestedValues
        ]);

        // Кодируем массив NestedConfig
        const nestedConfigsArray = buildCellTreeFromCellArray([nestedConfigCell1, nestedConfigCell2]);

        // Кодируем OuterConfig
        const outerConfigCell = createTupleCell([
            uintCell(42n), // mainId
            nestedConfigsArray, // nestedConfigs
        ]);

        // Устанавливаем значения и типы
        console.log(outerConfigCell);
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });

        // Проверяем результат
    });
    it('should decode struct with 2 static array of nested structs', async () => {
        /*    
        struct NestedConfig {
            uint256 nestedId;
            uint256[] nestedValues;
        }

        struct OuterConfig {
            uint256 mainId;
            NestedConfig[] nestedConfigs; 
            NestedConfig[] nestedConfigs2; 
        }
        */
        // Определяем структуру типов
        const types = [
            'tuple(uint256, tuple(uint256, uint256[])[2], tuple(uint256, uint256[])[2])', // OuterConfig
        ];

        // Определяем значения
        const values = [
            [
                42, // mainId
                [
                    [9, [8, 7, 6]], // NestedConfig #1
                    [12, [11, 10]], // NestedConfig #2
                ],
                [
                    [1, [2, 3, 4]], // NestedConfig #1
                    [5, [6, 7]], // NestedConfig #2
                ],
            ],
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);

        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);
        const NESTED_CONFIG_ARRAY = createType(NESTED_CONFIG_TYPE, 0n, STATICARRAY, 2n);

        // Описание структуры OuterConfig
        const OUTER_CONFIG_TYPE = 23n;
        const outerConfigDescription = createTupleDescription([UINT256, NESTED_CONFIG_ARRAY, NESTED_CONFIG_ARRAY]);
        typlesTon.set(OUTER_CONFIG_TYPE, outerConfigDescription);

        // Кодируем NestedConfig1
        const nestedArrayCell1 = encode32BytesArrayToCell([8n, 7n, 6n]);
        const nestedConfigCell1 = createTupleCell([
            uintCell(9n), // nestedId
            nestedArrayCell1, // nestedValues
        ]);

        // Кодируем NestedConfig2
        const nestedArrayCell2 = encode32BytesArrayToCell([11n, 10n]);
        const nestedConfigCell2 = createTupleCell([
            uintCell(12n), // nestedId
            nestedArrayCell2, // nestedValues
        ]);

        // Кодируем массив NestedConfig
        const nestedConfigsArray = buildCellTreeFromCellArray([nestedConfigCell1, nestedConfigCell2]);
        //кодируем второй
        // Кодируем NestedConfig1
        const nestedArrayCell21 = encode32BytesArrayToCell([2n, 3n, 4n]);
        const nestedConfigCell21 = createTupleCell([
            uintCell(1n), // nestedId
            nestedArrayCell21, // nestedValues
        ]);

        // Кодируем NestedConfig2
        const nestedArrayCell22 = encode32BytesArrayToCell([6n, 7n]);
        const nestedConfigCell22 = createTupleCell([
            uintCell(5n), // nestedId
            nestedArrayCell22, // nestedValues
        ]);

        // Кодируем массив NestedConfig
        const nestedConfigsArray2 = buildCellTreeFromCellArray([nestedConfigCell21, nestedConfigCell22]);
        // Кодируем OuterConfig
        const outerConfigCell = createTupleCell([
            uintCell(42n), // mainId
            nestedConfigsArray, // nestedConfigs
            nestedConfigsArray2, // nestedConfigs
        ]);

        // Устанавливаем значения и типы
        console.log(outerConfigCell);
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });

        // Проверяем результат
        expect(areCellTreesEqual(outerConfigCell, decoded.get(0n)!)).toBeTruthy();
    });
    it('should decode ChainConfig (bytes, uint64, uint8, bool)', async () => {
        // Описание структуры (единственный параметр типа кортежа)
        // ChainConfig = (bytes peerAddress, uint64 minGasLimit, uint8 decimals, bool paused)
        // В формате ethers это "tuple(bytes, uint64, uint8, bool)"

        const types = ['tuple(bytes, uint64, uint8, bool)'];

        // Пример значений
        const peerAddressHex = '801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0';
        const minGasLimit = 300_000n; // uint64
        const decimals = 18n; // uint8
        const paused = true; // bool

        const values = [['0x' + peerAddressHex, minGasLimit, decimals, paused]];

        // Кодируем данные с помощью ethers
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const BYTES_TYPE = createType(BYTESD, 0n, SINGLE, 0n);
        const UINT64_TYPE = createType(UINT, 64n, SINGLE, 0n);
        const UINT8_TYPE = createType(UINT, 8n, SINGLE, 0n);
        const BOOL_TYPE = createType(BOOL, 0n, SINGLE, 0n);
        const CHAIN_CONFIG_TYPE = 22n;
        const chainConfigTypeDescription = createTupleDescription([BYTES_TYPE, UINT64_TYPE, UINT8_TYPE, BOOL_TYPE]);

        //добавляем описание кастомного типа
        typlesTon.set(CHAIN_CONFIG_TYPE, chainConfigTypeDescription);

        //Формируем данные
        const peerAddressCell = buildCellTreeFromHex(peerAddressHex);
        const minGasLimitCell = uintCell(minGasLimit);
        const decimalsCell = uintCell(decimals);
        const pausedCell = boolCell(true); // bool
        const chainConfigCell = createTupleCell([peerAddressCell, minGasLimitCell, decimalsCell, pausedCell]);
        console.log(chainConfigCell);
        typesTon.set(0n, CHAIN_CONFIG_TYPE);
        // Кодируем данные
        const decoded = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ decoded });
        const tuple = decoded.get(0n)?.asSlice();
        const addrCell = tuple?.loadRef();
        console.log(buildString(addrCell!));
        expect(buildString(addrCell!)).toEqual(formatHexString(peerAddressHex));
        const minGasLimitCellD = tuple?.loadRef().asSlice();
        expect(BigInt(minGasLimitCellD!.loadRef().asSlice().loadUint(64))).toEqual(minGasLimit);
        const decimalsCellD = minGasLimitCellD?.loadRef().asSlice();
        expect(BigInt(decimalsCellD!.loadRef().asSlice().loadUint(8))).toEqual(decimals);
        const pausedCellD = decimalsCellD?.loadRef().asSlice();
        expect(pausedCellD!.loadRef().asSlice().loadBoolean()).toEqual(true);
    });
    it('should decode ChainConfigUpdate (uint256[], ChainConfig[])', async () => {
        // 1) Описание типов для Ethers:
        //
        //    ChainConfigUpdate = (uint256[], ChainConfig[])
        //    а ChainConfig = (bytes, uint64, uint8, bool)
        //
        // Поэтому для Ethers это выглядит как:
        // "tuple(uint256[], tuple(bytes, uint64, uint8, bool)[])"
        //
        // Имеем *один* входной параметр (кортеж).

        const types = ['tuple(uint256[], tuple(bytes, uint64, uint8, bool)[])'];

        // 2) Определим значения
        //
        // allowedChainIds => массив uint256
        // chainConfigs => массив структур ChainConfig

        const allowedChainIds = [42n, 56n, 100n];

        const peerAddressHex1 = '801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0';
        const peerAddressHex2 = 'abcdef123456'; // Просто пример покороче
        const chainConfigsValues = [
            [
                '0x' + peerAddressHex1, // bytes
                300_000n, // uint64
                18n, // uint8
                true, // bool
            ],
            ['0x' + peerAddressHex2, 200_000n, 10n, false],
        ];

        // Оборачиваем в массив, потому что у нас *один* параметр-кортеж:
        const values = [
            [
                allowedChainIds, // uint256[]
                chainConfigsValues, // (bytes, uint64, uint8, bool)[]
            ],
        ];

        // 3) Кодируем данные с помощью ethers
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);
        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // 4) Теперь формируем то же самое для TON-энкодера,

        // 4.1) Описываем базовые типы
        const BYTES_TYPE = createType(BYTESD, 0n, SINGLE, 0n);
        const UINT64_TYPE = createType(UINT, 64n, SINGLE, 0n);
        const UINT8_TYPE = createType(UINT, 8n, SINGLE, 0n);
        const BOOL_TYPE = createType(BOOL, 0n, SINGLE, 0n);

        // 4.2) Описание ChainConfig = (bytes, uint64, uint8, bool)
        const CHAIN_CONFIG_TYPE = 33n; // любое уникальное число
        const chainConfigDesc = createTupleDescription([BYTES_TYPE, UINT64_TYPE, UINT8_TYPE, BOOL_TYPE]);

        // Регистрируем описание в typlesTon
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        typlesTon.set(CHAIN_CONFIG_TYPE, chainConfigDesc);

        // Для массива ChainConfig[] создадим "динамический массив" типа
        //   createType(CHAIN_CONFIG_TYPE_ID, 0, DYNAMICARRAY, 0)
        const DYNAMIC_CHAIN_CONFIG = createType(CHAIN_CONFIG_TYPE, 0n, DYNAMICARRAY, 0n);

        // Для массива allowedChainIds => это массив UINT256
        //   createType(UINT=1n, size=256, DYNAMICARRAY=2n, 0n)
        const DYNAMIC_UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // 4.3) Описание ChainConfigUpdate = (uint256[], ChainConfig[])
        //   => createTupleDescription([DYNAMIC_UINT256_ARRAY, DYNAMIC_CHAIN_CONFIG])

        const CHAIN_CONFIG_UPDATE_TYPE_ID = 34n;
        const chainConfigUpdateDesc = createTupleDescription([
            DYNAMIC_UINT256_ARRAY, // allowedChainIds
            DYNAMIC_CHAIN_CONFIG, // chainConfigs
        ]);
        typlesTon.set(CHAIN_CONFIG_UPDATE_TYPE_ID, chainConfigUpdateDesc);

        // 5) Сформируем данные (valuesTon) для "ChainConfigUpdate"
        //    5.1) allowedChainIds => buildCellTreeFromCellArray(...) (или аналог)
        //         Но т.к. это массив UINT256, можно encode32BytesArrayToCell / buildCellTreeFromNumberArray
        //
        //    5.2) chainConfigs => массив структур ChainConfig => buildCellTreeFromCellArray

        // 5.1) allowedChainIds

        const allowedChainIdsCell = encode32BytesArrayToCell(allowedChainIds);

        // 5.2) chainConfigs => для каждого создаём tupleCell
        function encodeChainConfig(peerHex: string, gasLimit: bigint, dec: bigint, paused: boolean): Cell {
            // bytes
            const peerAddressCell = buildCellTreeFromHex(peerHex.replace(/^0x/, ''));
            const gasCell = uintCell(gasLimit);
            const decCell = uintCell(dec);
            const pausedCell = boolCell(paused);
            return createTupleCell([peerAddressCell, gasCell, decCell, pausedCell]);
        }

        const chainConfigsCells = chainConfigsValues.map(([addrHex, g, d, p]) =>
            encodeChainConfig(addrHex as string, g as bigint, d as bigint, p as boolean),
        );
        // Собираем их в список (dynamic array)
        const chainConfigsCell = buildCellTreeFromCellArray(chainConfigsCells);

        // 5.3) Собираем в одну tupleCell => ChainConfigUpdate
        const chainConfigUpdateCell = createTupleCell([
            allowedChainIdsCell, // uint256[]
            chainConfigsCell, // ChainConfig[]
        ]);

        // 6) Заполняем valuesTon и typesTon для энкодера
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();

        // В индекс 0 записываем нашу структуру (ChainConfigUpdate)
        typesTon.set(0n, CHAIN_CONFIG_UPDATE_TYPE_ID);
        console.log({ chainConfigUpdateCell });

        // 7) Вызываем encoder
        const resCell = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ resCell });

        // Сравниваем hex-строки
        /* const resHex = buildString(resCell);
        const expectedHex = formatHexString(encodedData);

        console.log('Ton-encoded:', resHex);
        console.log('Ethers-encoded:', expectedHex);

        expect(resHex).toEqual(expectedHex);*/
    });
    it('should decode full ChainConfigUpdate (uint256[], ChainConfig[])', async () => {
        // 1) Описание типов для Ethers:
        //
        //    ChainConfigUpdate = (uint256[], ChainConfig[])
        //    а ChainConfig = (bytes, uint64, uint8, bool)
        //
        // Поэтому для Ethers это выглядит как:
        // "tuple(uint256[], tuple(bytes, uint64, uint8, bool)[])"
        //
        //             bytes memory _srcSender,

        const types = ['bytes', 'uint256', 'bytes', 'tuple(uint256[], tuple(bytes, uint64, uint8, bool)[])'];

        // 2) Определим значения
        //
        // allowedChainIds => массив uint256
        // chainConfigs => массив структур ChainConfig

        const allowedChainIds = [42n, 56n, 100n];
        const srcSender = 'deadbeef';
        const srcChainId = 11n;
        const srcToken = 'beefdead';

        const peerAddressHex1 = '801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0';
        const peerAddressHex2 = 'abcdef123456'; // Просто пример покороче
        const chainConfigsValues = [
            [
                '0x' + peerAddressHex1, // bytes
                300_000n, // uint64
                18n, // uint8
                true, // bool
            ],
            ['0x' + peerAddressHex2, 200_000n, 10n, false],
        ];

        // Оборачиваем в массив, потому что у нас *один* параметр-кортеж:
        const values = [
            '0x' + srcSender,
            srcChainId,
            '0x' + srcToken,
            [
                allowedChainIds, // uint256[]
                chainConfigsValues, // (bytes, uint64, uint8, bool)[]
            ],
        ];

        // 3) Кодируем данные с помощью ethers
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);
        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        // 4.1) Описываем базовые типы
        const BYTES_TYPE = createType(BYTESD, 0n, SINGLE, 0n);
        const UINT64_TYPE = createType(UINT, 64n, SINGLE, 0n);
        const UINT256_TYPE = createType(UINT, 256n, SINGLE, 0n);
        const UINT8_TYPE = createType(UINT, 8n, SINGLE, 0n);
        const BOOL_TYPE = createType(BOOL, 0n, SINGLE, 0n);

        // 4.2) Описание ChainConfig = (bytes, uint64, uint8, bool)
        const CHAIN_CONFIG_TYPE = 33n; // любое уникальное число
        const chainConfigDesc = createTupleDescription([BYTES_TYPE, UINT64_TYPE, UINT8_TYPE, BOOL_TYPE]);
        // Регистрируем описание в typlesTon
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        typlesTon.set(CHAIN_CONFIG_TYPE, chainConfigDesc);
        const DYNAMIC_CHAIN_CONFIG = createType(CHAIN_CONFIG_TYPE, 0n, DYNAMICARRAY, 0n);
        const DYNAMIC_UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);
        const chainConfigUpdateDesc = createTupleDescription([
            DYNAMIC_UINT256_ARRAY, // allowedChainIds
            DYNAMIC_CHAIN_CONFIG, // chainConfigs
        ]);
        const CHAIN_CONFIG_UPDATE_TYPE_ID = 34n;
        typlesTon.set(CHAIN_CONFIG_UPDATE_TYPE_ID, chainConfigUpdateDesc);

        // 6) Заполняем valuesTon и typesTon для энкодера
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();

        // В индекс 0 записываем нашу структуру (ChainConfigUpdate)
        typesTon.set(0n, BYTES_TYPE);
        typesTon.set(1n, UINT256_TYPE);
        typesTon.set(2n, BYTES_TYPE);
        typesTon.set(3n, CHAIN_CONFIG_UPDATE_TYPE_ID);

        // 7) Вызываем encoder
        const resCell = await encoderSingle.getDecodedAsMap(ct, typesTon, typlesTon);
        console.log({ resCell });

        //const decoded = await encoderSingle.getConfigDecode(ct);
        //console.log({ decoded });
    });
    it('should decode execute proposal', async () => {
        const srcProtocolId = '0x1111111111111111111111111111111111111111111111111111111111111111'; // bytes32 _srcProtocolId
        const srcChainId = 137; // uint256 _srcChainId
        const srcBlockNumber = 12345; // uint256 _srcBlockNumber
        // bytes32[2] _srcOpTxId
        const srcOpTxId = [
            '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
            '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        ];
        // --- Подготовим внутренние данные для поля _params ---
        const dstPeer = '0x112233'; // bytes
        const messageType = '0x01'; // bytes1
        const localParams = '0x99aabbcc'; // bytes
        // Кодируем внутренний набор ( _dstPeer, _messageType, _localParams )
        const encodedParams = ethers.AbiCoder.defaultAbiCoder().encode(
            ['bytes', 'bytes1', 'bytes'],
            [dstPeer, messageType, localParams],
        );

        // --- Теперь кодируем всё в одно поле data ---
        // Структура: (bytes32, uint256, uint256, bytes32[2], bytes)
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(
            ['bytes32', 'uint256', 'uint256', 'bytes32[2]', 'bytes'],
            [srcProtocolId, srcChainId, srcBlockNumber, srcOpTxId, encodedParams],
        );
        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data:', encodedData);

        const tonEncoder1 = new TonEncoder();
        tonEncoder1.addType(tonEncoder1.BYTES32);
        tonEncoder1.addType(tonEncoder1.UINT256);
        tonEncoder1.addType(tonEncoder1.UINT256);
        tonEncoder1.addType(tonEncoder1.BYTES32ARRAYS2);
        tonEncoder1.addType(tonEncoder1.BYTES);
        console.log(`tonEncoder1.BYTES32: ${tonEncoder1.BYTES32}`);
        console.log(`tonEncoder1.UINT256: ${tonEncoder1.UINT256}`);
        console.log(`tonEncoder1.BYTES32ARRAYS2: ${tonEncoder1.BYTES32ARRAYS2}`);
        console.log(`tonEncoder1.BYTES: ${tonEncoder1.BYTES}`);

        const resCell = await encoderSingle.getDecodedAsMap(ct, tonEncoder1.types, tonEncoder1.tuplesData);
        console.log({ resCell });

        //const decoded = await encoderSingle.getConfigDecode(ct);
        //console.log({ decoded });
    });
    it('should decode DeployTokenData', async () => {
        /*
        struct DeployTokenData {
            bytes     owner;               // the address of the initial {AccessControl.DEFAULT_ADMIN_ROLE}
            string    name;                // the {ERC20.name} of the {UTSToken} token
            string    symbol;              // the {ERC20.symbol} of the {UTSToken} token
            uint8     decimals;            // the {ERC20.decimals} of the {UTSToken} token
            uint256   initialSupply;       // total initial {UTSToken} supply to mint
            uint256   mintedAmountToOwner; // initial {UTSToken} supply to mint to {owner} balance
            bool      pureToken;           // flag indicating whether the {UTSToken} is use lock/unlock or mint/burn mechanism for bridging
            bool      mintable;            // flag indicating whether {owner} can mint an unlimited amount of {UTSToken} tokens
            bool      globalBurnable;      // flag indicating whether the {UTSToken} is globally burnable by anyone
            bool      onlyRoleBurnable;    // flag indicating whether only addresses with the {AccessControl.BURNER_ROLE} can burn tokens
            bool      feeModule;           // flag indicating whether the {UTSToken} is supports the fee deducting for bridging
            bytes     router;              // the address of the authorized {UTSRouter}
            uint256[] allowedChainIds;     // chains Ids available for bridging in both directions
            ChainConfig[] chainConfigs;    // {ChainConfig} settings for the corresponding {allowedChainIds}
            bytes32   salt;                // value used for precalculation of {UTSToken} contract address
        }
        */

        // Определяем типы для структуры DeployTokenData
        const types = [
            'tuple(' +
                'bytes,' + // owner
                'string,' + // name
                'string,' + // symbol
                'uint8,' + // decimals
                'uint256,' + // initialSupply
                'uint256,' + // mintedAmountToOwner
                'bool,' + // pureToken
                'bool,' + // mintable
                'bool,' + // globalBurnable
                'bool,' + // onlyRoleBurnable
                'bool,' + // feeModule
                'bytes,' + // router
                'uint256[],' + // allowedChainIds
                'tuple(bytes, uint64, uint8, bool)[],' + // chainConfigs
                'bytes32' + // salt
                ')',
        ];

        // Данные для кодирования
        const deployTokenData = [
            '0x801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0', // owner
            'UTSToken', // name
            'UTS', // symbol
            18, // decimals
            1_000_000n, // initialSupply
            500_000n, // mintedAmountToOwner
            true, // pureToken
            true, // mintable
            false, // globalBurnable
            true, // onlyRoleBurnable
            false, // feeModule
            '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890', // router
            [1n, 2n], // allowedChainIds
            [
                [
                    '0x801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0', // bytes
                    300_000n, // uint64
                    18, // uint8
                    true, // bool
                ],
                [
                    '0xabcdef123456', // bytes
                    200_000n, // uint64
                    10, // uint8
                    false, // bool
                ],
            ], // chainConfigs
            '0x3214567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef', // salt
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, [deployTokenData]);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data (Ethers):', encodedData);

        const enc = new TonEncoder();
        // 4.2) Описание ChainConfig = (bytes, uint64, uint8, bool)
        const CHAIN_CONFIG_TYPE = 33n; // любое уникальное число
        const descriptionCell = enc.addTuple(CHAIN_CONFIG_TYPE, [enc.BYTES, enc.UINT64, enc.UINT8, enc.BOOL]);
        const DYNAMIC_CHAIN_CONFIG = enc.createType(CHAIN_CONFIG_TYPE, 0n, DYNAMICARRAY, 0n);
        console.log({ descriptionCell });

        const DEPLOY_TOKEN_DATA_TYPE = 44n;
        const dtdDesc = enc.addTuple(DEPLOY_TOKEN_DATA_TYPE, [
            enc.BYTES, //owner
            enc.STRING, //name
            enc.STRING, //symbol
            enc.UINT8, //decimals
            enc.UINT256, //initialSupply
            enc.UINT256, // mintedAmountToOwner
            enc.BOOL, // pureToken
            enc.BOOL, // mintable
            enc.BOOL, // globalBurnable
            enc.BOOL, // onlyRoleBurnable
            enc.BOOL, // feeModule
            enc.BYTES, // router
            enc.UINT256ARRAYD, // allowedChainIds
            DYNAMIC_CHAIN_CONFIG, // chainConfigs
            enc.BYTES32, //salt
        ]);

        const dtdDescOnchain = await encoderSingle.getViewGetDeployTokenDataTypeDescription();
        expect(dtdDesc).toEqualCell(dtdDescOnchain);

        enc.addType(DEPLOY_TOKEN_DATA_TYPE);

        console.log(`BYTES32: ${enc.BYTES32}`);
        console.log(`UINT256: ${enc.UINT256}`);
        console.log(`BYTES32ARRAYS2: ${enc.BYTES32ARRAYS2}`);
        console.log(`BYTES: ${enc.BYTES}`);

        const resCell = await encoderSingle.getDecodedAsMap(ct, enc.types, enc.tuplesData);
        const onchainDecoded = await encoderSingle.getDecodeTokenDataasCell(ct);
        expect(resCell.get(0n)).toEqualCell(onchainDecoded);
        console.log({ resCell });

        const dtd = await encoderSingle.getDecodeTokenDataas(ct);
        const ownerSlice = beginCell()
            .storeBuffer(Buffer.from('801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0', 'hex'))
            .endCell()
            .asSlice();
        const routerSlice = beginCell()
            .storeBuffer(Buffer.from('abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890', 'hex'))
            .endCell()
            .asSlice();
        const saltSlice = beginCell()
            .storeBuffer(Buffer.from('3214567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef', 'hex'))
            .endCell()
            .asSlice();
        expect(dtd.owner).toEqualSlice(ownerSlice);
        expect(dtd.name).toEqual('UTSToken');
        expect(dtd.symbol).toEqual('UTS');
        expect(dtd.decimals).toEqual(18n);
        expect(dtd.initialSupply).toEqual(1000000n);
        expect(dtd.mintedAmountToOwner).toEqual(500000n);
        expect(dtd.pureToken).toEqual(true);
        expect(dtd.mintable).toEqual(true);
        expect(dtd.globalBurnable).toEqual(false);
        expect(dtd.onlyRoleBurnable).toEqual(true);
        expect(dtd.feeModule).toEqual(false);
        expect(dtd.router).toEqualSlice(routerSlice);
        expect(dtd.salt).toEqual(saltSlice.loadUintBig(256));

        const ccfg1 = dtd.chainConfigs.get(1n);
        expect(ccfg1?.peer_address).toEqualSlice(ownerSlice);
        expect(ccfg1?.min_gas_limit).toEqual(300_000n);
        expect(ccfg1?.decimals).toEqual(18n);
        expect(ccfg1?.paused).toEqual(true);

        const ccfg2 = dtd.chainConfigs.get(2n);
        expect(ccfg2?.peer_address).toEqualSlice(
            beginCell().storeBuffer(Buffer.from('abcdef123456', 'hex')).endCell().asSlice(),
        );
        expect(ccfg2?.min_gas_limit).toEqual(200_000n);
        expect(ccfg2?.decimals).toEqual(10n);
        expect(ccfg2?.paused).toEqual(false);

        console.log({ dtd });
        //const decoded = await encoderSingle.getConfigDecode(ct);
        //console.log({ decoded });
    });
    it('should decode DeployConnectorData', async () => {
        /*
        struct DeployConnectorData {
            owner: Slice; // the address of the initial {AccessControl.DEFAULT_ADMIN_ROLE}
            underlyingToken: Slice; // underlying ERC20 token address
            feeModule: Bool; // flag indicating whether the {UTSConnector} is supports the fee deducting for bridging
            router: Slice; // the address of the authorized {UTSRouter}
            chainConfigs: map<Int as uint256, ChainConfig>; // {ChainConfig} settings for the corresponding {allowedChainIds}
            salt: Int as uint256; // value used for precalculation of {UTSConnector} contract address
        }
        struct DeployConnectorData {
            bytes     owner;            // the address of the initial {AccessControl.DEFAULT_ADMIN_ROLE}
            bytes     underlyingToken;  // underlying ERC20 token address
            bool      feeModule;        // flag indicating whether the {UTSConnector} is supports the fee deducting for bridging
            bytes     router;           // the address of the authorized {UTSRouter}
            uint256[] allowedChainIds;  // chains Ids available for bridging in both directions
            ChainConfig[] chainConfigs; // {ChainConfig} settings for the corresponding {allowedChainIds}
            bytes32   salt;             // value used for precalculation of {UTSConnector} contract address
        }
        */

        // Определяем типы для структуры DeployTokenData
        const types = [
            'tuple(' +
                'bytes,' + // owner
                'bytes,' + // underlyingToken
                'bool,' + // feeModule
                'bytes,' + // router
                'uint256[],' + // allowedChainIds
                'tuple(bytes, uint64, uint8, bool)[],' + // chainConfigs
                'bytes32' + // salt
                ')',
        ];

        // Данные для кодирования
        const deployConnectorData = [
            '0x801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0', // owner
            '0x8029124bcf672d5dd963ec4f4b5af569bd0d94560be9ca8ab8144aefa7b2deb0e681', // underlyingToken
            false, // feeModule
            '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890', // router
            [1n, 2n], // allowedChainIds
            [
                [
                    '0x801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0', // bytes
                    300_000n, // uint64
                    18, // uint8
                    true, // bool
                ],
                [
                    '0xabcdef123456', // bytes
                    200_000n, // uint64
                    10, // uint8
                    false, // bool
                ],
            ], // chainConfigs
            '0x3214567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef', // salt
        ];

        // Кодируем данные
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, [deployConnectorData]);

        const ct = buildCellTreeFromHex(encodedData.replace(/^0x/, ''));
        console.log('Encoded Data (Ethers):', encodedData);

        const enc = new TonEncoder();
        // 4.2) Описание ChainConfig = (bytes, uint64, uint8, bool)
        const CHAIN_CONFIG_TYPE = 33n; // любое уникальное число
        const descriptionCell = enc.addTuple(CHAIN_CONFIG_TYPE, [enc.BYTES, enc.UINT64, enc.UINT8, enc.BOOL]);
        const DYNAMIC_CHAIN_CONFIG = enc.createType(CHAIN_CONFIG_TYPE, 0n, DYNAMICARRAY, 0n);
        console.log({ descriptionCell });

        const DEPLOY_CONNECTOR_DATA_TYPE = 45n;
        const dtdDesc = enc.addTuple(DEPLOY_CONNECTOR_DATA_TYPE, [
            enc.BYTES, //owner
            enc.BYTES, //underlyingToken
            enc.BOOL, // feeModule
            enc.BYTES, // router
            enc.UINT256ARRAYD, // allowedChainIds
            DYNAMIC_CHAIN_CONFIG, // chainConfigs
            enc.BYTES32, //salt
        ]);

        const dtdDescOnchain = await encoderSingle.getViewGetDeployConnectorDataTypeDescription();
        expect(dtdDesc).toEqualCell(dtdDescOnchain);

        enc.addType(DEPLOY_CONNECTOR_DATA_TYPE);

        console.log(`BYTES32: ${enc.BYTES32}`);
        console.log(`UINT256: ${enc.UINT256}`);
        console.log(`BYTES32ARRAYS2: ${enc.BYTES32ARRAYS2}`);
        console.log(`BYTES: ${enc.BYTES}`);

        const resCell = await encoderSingle.getDecodedAsMap(ct, enc.types, enc.tuplesData);
        const onchainDecoded = await encoderSingle.getDecodeConnectorDataasCell(ct);
        expect(resCell.get(0n)).toEqualCell(onchainDecoded);
        console.log({ resCell });

        const dtd = await encoderSingle.getDecodeConnectorDataas(ct);
        const ownerSlice = beginCell()
            .storeBuffer(Buffer.from('801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0', 'hex'))
            .endCell()
            .asSlice();
        const underlyingSlice = beginCell()
            .storeBuffer(Buffer.from('8029124bcf672d5dd963ec4f4b5af569bd0d94560be9ca8ab8144aefa7b2deb0e681', 'hex'))
            .endCell()
            .asSlice();
        const routerSlice = beginCell()
            .storeBuffer(Buffer.from('abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890', 'hex'))
            .endCell()
            .asSlice();
        const saltSlice = beginCell()
            .storeBuffer(Buffer.from('3214567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef', 'hex'))
            .endCell()
            .asSlice();
        expect(dtd.owner).toEqualSlice(ownerSlice);
        expect(dtd.underlyingToken).toEqualSlice(underlyingSlice);
        expect(dtd.feeModule).toEqual(false);
        expect(dtd.router).toEqualSlice(routerSlice);
        expect(dtd.salt).toEqual(saltSlice.loadUintBig(256));

        const ccfg1 = dtd.chainConfigs.get(1n);
        expect(ccfg1?.peer_address).toEqualSlice(ownerSlice);
        expect(ccfg1?.min_gas_limit).toEqual(300_000n);
        expect(ccfg1?.decimals).toEqual(18n);
        expect(ccfg1?.paused).toEqual(true);

        const ccfg2 = dtd.chainConfigs.get(2n);
        expect(ccfg2?.peer_address).toEqualSlice(
            beginCell().storeBuffer(Buffer.from('abcdef123456', 'hex')).endCell().asSlice(),
        );
        expect(ccfg2?.min_gas_limit).toEqual(200_000n);
        expect(ccfg2?.decimals).toEqual(10n);
        expect(ccfg2?.paused).toEqual(false);

        console.log({ dtd });
        //const decoded = await encoderSingle.getConfigDecode(ct);
        //console.log({ decoded });
    });
    it('should decode Deployment Router Execute DeployTokenData onchain', async () => {
        /*
        struct DeployTokenData {
            bytes     owner;               // the address of the initial {AccessControl.DEFAULT_ADMIN_ROLE}
            string    name;                // the {ERC20.name} of the {UTSToken} token
            string    symbol;              // the {ERC20.symbol} of the {UTSToken} token
            uint8     decimals;            // the {ERC20.decimals} of the {UTSToken} token
            uint256   initialSupply;       // total initial {UTSToken} supply to mint
            uint256   mintedAmountToOwner; // initial {UTSToken} supply to mint to {owner} balance
            bool      pureToken;           // flag indicating whether the {UTSToken} is use lock/unlock or mint/burn mechanism for bridging
            bool      mintable;            // flag indicating whether {owner} can mint an unlimited amount of {UTSToken} tokens
            bool      globalBurnable;      // flag indicating whether the {UTSToken} is globally burnable by anyone
            bool      onlyRoleBurnable;    // flag indicating whether only addresses with the {AccessControl.BURNER_ROLE} can burn tokens
            bool      feeModule;           // flag indicating whether the {UTSToken} is supports the fee deducting for bridging
            bytes     router;              // the address of the authorized {UTSRouter}
            uint256[] allowedChainIds;     // chains Ids available for bridging in both directions
            ChainConfig[] chainConfigs;    // {ChainConfig} settings for the corresponding {allowedChainIds}
            bytes32   salt;                // value used for precalculation of {UTSToken} contract address
        }
        */

        // Определяем типы для структуры DeployTokenData
        const types = [
            'tuple(' +
                'bytes,' + // owner
                'string,' + // name
                'string,' + // symbol
                'uint8,' + // decimals
                'uint256,' + // initialSupply
                'uint256,' + // mintedAmountToOwner
                'bool,' + // pureToken
                'bool,' + // mintable
                'bool,' + // globalBurnable
                'bool,' + // onlyRoleBurnable
                'bool,' + // feeModule
                'bytes,' + // router
                'uint256[],' + // allowedChainIds
                'tuple(bytes, uint64, uint8, bool)[],' + // chainConfigs
                'bytes32' + // salt
                ')',
        ];

        // Данные для кодирования
        const deployTokenData = [
            '0x801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0', // owner
            'UTSToken', // name
            'UTS', // symbol
            18, // decimals
            1_000_000n, // initialSupply
            500_000n, // mintedAmountToOwner
            true, // pureToken
            true, // mintable
            false, // globalBurnable
            true, // onlyRoleBurnable
            false, // feeModule
            '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890', // router
            [1n, 2n], // allowedChainIds
            [
                [
                    '0x801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0', // bytes
                    300_000n, // uint64
                    18, // uint8
                    true, // bool
                ],
                [
                    '0xabcdef123456', // bytes
                    200_000n, // uint64
                    10, // uint8
                    false, // bool
                ],
            ], // chainConfigs
            '0x3214567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef', // salt
        ];

        // Кодируем данные
        const encodedDeployData = ethers.AbiCoder.defaultAbiCoder().encode(types, [deployTokenData]);

        const ctDeployData = buildCellTreeFromHex(encodedDeployData.replace(/^0x/, ''));
        console.log('Encoded Data (Ethers):', encodedDeployData);

        const encodedFull = ethers.AbiCoder.defaultAbiCoder().encode(
            ['bool', 'bytes', 'bytes'],
            [true, '0x801f4b5af569bd0d94560be9ca8a9124bcf672d5dd963ec4b8144aefa7e681b2deb0', encodedDeployData],
        );
        const ct = buildCellTreeFromHex(encodedFull.replace(/^0x/, ''));
        console.log('Encoded Data (Ethers):', encodedFull);


        const enc = new TonEncoder();
        enc.addType(enc.BOOL);
        enc.addType(enc.BYTES);
        enc.addType(enc.BYTES);
        const resCell = await encoderSingle.getDecodedAsMap(ct, enc.types, enc.tuplesData);
        const onchainDecoded = await encoderSingle.getDecodeDeploymentRouterExecute(ct);
        expect(resCell.get(0n)).toEqualCell(onchainDecoded!.get(0n)!);
        expect(resCell.get(1n)).toEqualCell(onchainDecoded!.get(1n)!);
        expect(resCell.get(2n)).toEqualCell(onchainDecoded!.get(2n)!);
    });
});
