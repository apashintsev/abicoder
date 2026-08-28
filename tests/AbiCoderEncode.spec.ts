import { Blockchain, SandboxContract, TreasuryContract } from '@ton/sandbox';
import { beginCell, Cell, Dictionary, toNano } from '@ton/core';
import { AbiCoder, ChainConfig, RequestToUpdateConfig } from '../wrappers/AbiCoder';
import '@ton/test-utils';
import { compile } from '@ton/blueprint';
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

describe('AbiCoder', () => {
    let code: Cell;

    beforeAll(async () => {
        code = await compile('AbiCoder');
    });

    let blockchain: Blockchain;
    let deployer: SandboxContract<TreasuryContract>;
    let encoderSingle: SandboxContract<AbiCoder>;

    beforeEach(async () => {
        blockchain = await Blockchain.create();

        encoderSingle = blockchain.openContract(
            AbiCoder.createFromConfig(
                {
                    id: 0,
                    counter: 0,
                },
                code,
            ),
        );

        deployer = await blockchain.treasury('deployer');

        const deployResult = await encoderSingle.sendDeploy(deployer.getSender(), toNano('0.05'));

        expect(deployResult.transactions).toHaveTransaction({
            from: deployer.address,
            to: encoderSingle.address,
            deploy: true,
            success: true,
        });
    });

    it('should deploy', async () => {
        // the check is done inside beforeEach
        // blockchain and abiCoder are ready to use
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
    it('should encode simple types', async () => {
        const types = ['uint256', 'address', 'string'];
        const values = [42, '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', 'Hello world!'];
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);
        //console.log({encodedData})
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const ADDRESST = createType(ADDRESS, 0n, SINGLE, 0n);
        const STRINGT = createType(STRING, 0n, SINGLE, 0n);
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        valuesTon.set(0n, uintCell(42n));
        typesTon.set(0n, UINT256);
        valuesTon.set(1n, addressCell(0x742d35cc6634c0532925a3b844bc454e4438f44en));
        typesTon.set(1n, ADDRESST);
        const messageBytes = bytesToHex(Array.from(ethers.toUtf8Bytes('Hello world!')));
        //console.log({messageBytes})
        valuesTon.set(2n, beginCell().storeBuffer(Buffer.from(messageBytes, 'hex')).endCell());
        typesTon.set(2n, STRINGT);
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, Dictionary.empty());
        console.log({ res });
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode dynamic array of strings', async () => {
        const stringArray = ['A', 'B', 'C'];
        const types = ['uint256', 'string[]', 'string'];
        const values = [42, stringArray, 'Hello world!'];
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);

        let dynamicArrayCell = beginCell()
            .storeRef(beginCell().storeUint(0x41, 8).endCell())
            .storeRef(
                beginCell()
                    .storeRef(beginCell().storeUint(0x42, 8).endCell())
                    .storeRef(beginCell().storeRef(beginCell().storeUint(0x43, 8).endCell()).endCell())
                    .endCell(),
            )
            .endCell();

        //console.log({encodedData})
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typles: Dictionary<bigint, Cell> = Dictionary.empty();

        valuesTon.set(0n, beginCell().storeUint(42, 256).endCell());
        typesTon.set(0n, createType(UINT, 256n, SINGLE, 0n));
        valuesTon.set(1n, dynamicArrayCell);
        typesTon.set(1n, createType(STRING, 0n, DYNAMICARRAY, 0n));
        const messageBytes = bytesToHex(Array.from(ethers.toUtf8Bytes('Hello world!')));
        //console.log({messageBytes})
        valuesTon.set(2n, beginCell().storeBuffer(Buffer.from(messageBytes, 'hex')).endCell());
        typesTon.set(2n, createType(STRING, 0n, SINGLE, 0n));
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typles);
        console.log({ res });
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode send proposal', async () => {
        // Моковые данные
        const dstToken = '0x0000000000000000000000000000000000000001'; // Адрес токена
        const BRIDGE_MESSAGE_TYPE = ethers.getBytes('0x01'); // bytes1
        const sender = '0x0000000000000000000000000000000000000002'; // Отправитель
        const to = '0x0000000000000000000000000000000000000003'; // Получатель
        const amount = ethers.parseUnits('100', 18); // 100 токенов с 18 знаками после запятой
        const chainId = 1n; // Ethereum Mainnet
        const senderBytes = ethers.getBytes(sender); // Преобразование в байты
        const srcDecimals = 18n; // Десятичные знаки исходного токена
        const dstGasLimit = 100000n; // Примерное значение лимита газа
        const customPayload = ethers.getBytes('0x1234'); // Кастомные данные

        // Кодирование вложенных данных
        const nestedTypes = ['bytes', 'bytes', 'uint256', 'uint256', 'bytes', 'uint8', 'uint64', 'bytes'];
        const nestedValues = [
            senderBytes,
            ethers.getBytes(to),
            amount,
            chainId,
            senderBytes,
            srcDecimals,
            dstGasLimit,
            customPayload,
        ];

        const nestedEncoded = ethers.AbiCoder.defaultAbiCoder().encode(nestedTypes, nestedValues);
        console.log('Nested Encoded Data:', nestedEncoded);
        // Основное кодирование с верхним энкодом
        const topLevelTypes = ['bytes', 'bytes1', 'bytes'];
        const topLevelValues = [ethers.getBytes(dstToken), BRIDGE_MESSAGE_TYPE, nestedEncoded];

        const finalEncodedData = ethers.AbiCoder.defaultAbiCoder().encode(topLevelTypes, topLevelValues);

        console.log('Encoded Data:', finalEncodedData);

        //===
        /*console.log(`UINT256 ${tonEncoder.UINT256}`)
            console.log(`BYTES ${tonEncoder.BYTES}`);
            console.log(`BYTES1 ${tonEncoder.BYTES1}`);
            console.log(`UINT8 ${tonEncoder.UINT8}`);
            console.log(`UINT64 ${tonEncoder.UINT64}`); */
        const tonEncoder = new TonEncoder();
        tonEncoder.addValue(beginCell().storeBuffer(Buffer.from(senderBytes)).endCell(), tonEncoder.BYTES);
        tonEncoder.addValue(
            beginCell()
                .storeBuffer(Buffer.from(ethers.getBytes(to)))
                .endCell(),
            tonEncoder.BYTES,
        );

        tonEncoder.addValue(uintCell(amount), tonEncoder.UINT256);
        tonEncoder.addValue(uintCell(chainId), tonEncoder.UINT256);
        tonEncoder.addValue(beginCell().storeBuffer(Buffer.from(senderBytes)).endCell(), tonEncoder.BYTES);
        tonEncoder.addValue(uintCell(srcDecimals), tonEncoder.UINT8);
        tonEncoder.addValue(uintCell(dstGasLimit), tonEncoder.UINT64);
        tonEncoder.addValue(beginCell().storeBuffer(Buffer.from(customPayload)).endCell(), tonEncoder.BYTES);

        const decodedInner = await encoderSingle.getEncodedAsCell(
            tonEncoder.values,
            tonEncoder.types,
            tonEncoder.tuplesData,
        );
        console.log({ decodedInner });
        expect(buildString(decodedInner)).toEqual(formatHexString(nestedEncoded));

        const tonEncFull = new TonEncoder();
        tonEncFull.addValue(
            beginCell()
                .storeBuffer(Buffer.from(ethers.getBytes(dstToken)))
                .endCell(),
            tonEncoder.BYTES,
        );
        tonEncFull.addValue(
            beginCell()
                .storeBuffer(Buffer.from(ethers.getBytes(BRIDGE_MESSAGE_TYPE)))
                .endCell(),
            tonEncoder.BYTES1,
        );
        tonEncFull.addValue(decodedInner, tonEncoder.BYTES);
        const decodedFull = await encoderSingle.getEncodedAsCell(
            tonEncFull.values,
            tonEncFull.types,
            tonEncFull.tuplesData,
        );
        console.log({ decodedFull });
        expect(buildString(decodedFull)).toEqual(formatHexString(finalEncodedData));
    });
    /**/
    it('should encode struct', async () => {
        /*    
        struct ChainConfig {
            uint64  minGasLimit;
            uint8   decimals;  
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

        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const TYPLE = 21n;
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const typleDescription = createTupleDescription([UINT256, UINT256, UINT256]);
        console.log({ typleDescription });

        typlesTon.set(TYPLE, typleDescription);

        let tupleCell = createTupleCell([2, 3, 4]);

        valuesTon.set(0n, uintCell(5n));
        typesTon.set(0n, UINT256);
        valuesTon.set(1n, tupleCell);
        typesTon.set(1n, TYPLE);

        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode uint256 with nested tuple', async () => {
        /*    
    struct NestedConfig {
        uint64  gasPrice;
        uint32  blockLimit;
    }

        uint256 chainId;
        NestedConfig nestedConfig; 
    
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

        console.log('Encoded Data:', encodedData);

        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const TYPLE = 22n;
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const typleDescription = createTupleDescription([UINT256, UINT256]);
        console.log({ typleDescription });

        typlesTon.set(TYPLE, typleDescription);

        let nestedTupleCell = createTupleCell([1000, 2000]);

        valuesTon.set(0n, uintCell(42n));
        typesTon.set(0n, UINT256);
        valuesTon.set(1n, nestedTupleCell);
        typesTon.set(1n, TYPLE);

        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode uint with dynamic array', async () => {
        /*    
            uint256 chainId;
            uint256[] limits;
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

        console.log('Encoded Data:', encodedData);

        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // Создаём динамический массив в виде списка ячеек
        const arrayCell = encode32BytesArrayToCell([7n, 6n, 5n]);

        valuesTon.set(0n, uintCell(8n));
        typesTon.set(0n, UINT256);
        valuesTon.set(1n, arrayCell);
        typesTon.set(1n, UINT256_ARRAY);

        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode uint and fixed array', async () => {
        /*    
        uint256 chainId;
        uint256[3] limits;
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

        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_FIXED_ARRAY = createType(UINT, 256n, STATICARRAY, 3n);

        // Создаём фиксированный массив
        const arrayCell = encode32BytesArrayToCell([7n, 6n, 5n]);

        // Устанавливаем значения и типы
        valuesTon.set(0n, uintCell(8n));
        typesTon.set(0n, UINT256);
        valuesTon.set(1n, arrayCell);
        typesTon.set(1n, UINT256_FIXED_ARRAY);

        // Кодируем данные
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });

        // Проверяем результат
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode nested struct correctly', async () => {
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

        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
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
        valuesTon.set(0n, outerConfigCell);
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });

        // Проверяем результат
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode struct with dynamic array of nested structs  with dynamic array', async () => {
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

        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);
        console.log({ UINT256 });
        console.log({ UINT256_ARRAY });
        //console.log({nestedConfigDescription})
        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);
        const NESTED_CONFIG_ARRAY = createType(NESTED_CONFIG_TYPE, 0n, DYNAMICARRAY, 0n);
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
        valuesTon.set(0n, outerConfigCell);
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });

        // Проверяем результат
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode struct with static array of nested structs with static array', async () => {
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

        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, STATICARRAY, 2n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);
        console.log({ UINT256 });
        console.log({ UINT256_ARRAY });
        //console.log({nestedConfigDescription})
        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);
        const NESTED_CONFIG_ARRAY = createType(NESTED_CONFIG_TYPE, 0n, STATICARRAY, 2n);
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
        valuesTon.set(0n, outerConfigCell);
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });

        // Проверяем результат
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode struct with dynamic array of nested structs with static array', async () => {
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

        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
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
        valuesTon.set(0n, outerConfigCell);
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });

        // Проверяем результат
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode struct with 2 dynamic array of nested structs', async () => {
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

        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);
        console.log({ UINT256 });
        console.log({ UINT256_ARRAY });
        //console.log({nestedConfigDescription})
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

        // Устанавливаем значения и типы
        valuesTon.set(0n, outerConfigCell);
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });

        // Проверяем результат
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode struct with static array of nested structs', async () => {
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

        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);
        console.log({ UINT256 });
        console.log({ UINT256_ARRAY });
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
        valuesTon.set(0n, outerConfigCell);
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });

        // Проверяем результат
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode struct with 2 static array of nested structs', async () => {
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

        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
        const typesTon: Dictionary<bigint, bigint> = Dictionary.empty();
        const typlesTon: Dictionary<bigint, Cell> = Dictionary.empty();

        // Типы
        const UINT256 = createType(UINT, 256n, SINGLE, 0n);
        const UINT256_ARRAY = createType(UINT, 256n, DYNAMICARRAY, 0n);

        // Описание структуры NestedConfig
        const NESTED_CONFIG_TYPE = 22n;
        const nestedConfigDescription = createTupleDescription([UINT256, UINT256_ARRAY]);
        console.log({ UINT256 });
        console.log({ UINT256_ARRAY });
        //console.log({nestedConfigDescription})
        typlesTon.set(NESTED_CONFIG_TYPE, nestedConfigDescription);
        const NESTED_CONFIG_ARRAY = createType(NESTED_CONFIG_TYPE, 0n, STATICARRAY, 2n);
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

        // Устанавливаем значения и типы
        valuesTon.set(0n, outerConfigCell);
        typesTon.set(0n, OUTER_CONFIG_TYPE);

        // Кодируем данные
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });

        // Проверяем результат
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode ChainConfig (bytes, uint64, uint8, bool)', async () => {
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

        console.log('Encoded Data:', encodedData);

        // Инициализируем словари для кодирования TON
        const valuesTon: Dictionary<bigint, Cell> = Dictionary.empty();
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
        valuesTon.set(0n, chainConfigCell);
        typesTon.set(0n, CHAIN_CONFIG_TYPE);
        // Кодируем данные
        const res = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);
        console.log({ res });
        expect(buildString(res)).toEqual(formatHexString(encodedData));
    });
    it('should encode ChainConfigUpdate (uint256[], ChainConfig[])', async () => {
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
        console.log('Encoded Data (Ethers):', encodedData);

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
        valuesTon.set(0n, chainConfigUpdateCell);
        typesTon.set(0n, CHAIN_CONFIG_UPDATE_TYPE_ID);

        // 7) Вызываем encoder
        const resCell = await encoderSingle.getEncodedAsCell(valuesTon, typesTon, typlesTon);

        // Сравниваем hex-строки
        const resHex = buildString(resCell);
        const expectedHex = formatHexString(encodedData);

        console.log('Ton-encoded:', resHex);
        console.log('Ethers-encoded:', expectedHex);

        expect(resHex).toEqual(expectedHex);
    });
    it('should encode ChainConfigUpdate (uint256[], ChainConfig[]) on TVM', async () => {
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

        const allowedChainIds = [1n, 2n];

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
        console.log('Encoded Data (Ethers):', encodedData);
        var dat: RequestToUpdateConfig = {
            $$type: 'RequestToUpdateConfig',
            new_configs: Dictionary.empty(),
        };
        let cfg1: ChainConfig = {
            $$type: 'ChainConfig',
            min_gas_limit: 300_000n, // uint64
            decimals: 18n, // uint8
            paused: true, // bool
            peer_address: beginCell().storeBuffer(Buffer.from(peerAddressHex1, 'hex')).endCell().asSlice(),
        };
        let cfg2: ChainConfig = {
            $$type: 'ChainConfig',
            min_gas_limit: 200_000n, // uint64
            decimals: 10n, // uint8
            paused: false, // bool
            peer_address: beginCell().storeBuffer(Buffer.from(peerAddressHex2, 'hex')).endCell().asSlice(),
        };
        dat.new_configs.set(1n, cfg1);
        dat.new_configs.set(2n, cfg2);

        function encodeChainConfig(peerHex: string, gasLimit: bigint, dec: bigint, paused: boolean): Cell {
            // bytes
            const peerAddressCell = buildCellTreeFromHex(peerHex.replace(/^0x/, ''));
            const gasCell = uintCell(gasLimit);
            const decCell = uintCell(dec);
            const pausedCell = boolCell(paused);
            return createTupleCell([peerAddressCell, gasCell, decCell, pausedCell]);
        }
        const chcfg1_ts = encodeChainConfig('0x' + peerAddressHex1, cfg1.min_gas_limit, cfg1.decimals, cfg1.paused);
        const chcfg1_tvm = await encoderSingle.getViewEncodeChainConfig(
            cfg1.peer_address,
            cfg1.min_gas_limit,
            cfg1.decimals,
            cfg1.paused,
        );
        expect(areCellTreesEqual(chcfg1_tvm, chcfg1_ts)).toBeTruthy();
        const chcfg2_ts = encodeChainConfig('0x' + peerAddressHex2, cfg2.min_gas_limit, cfg2.decimals, cfg2.paused);
        const chcfg2_tvm = await encoderSingle.getViewEncodeChainConfig(
            cfg2.peer_address,
            cfg2.min_gas_limit,
            cfg2.decimals,
            cfg2.paused,
        );
        expect(areCellTreesEqual(chcfg2_tvm, chcfg2_ts)).toBeTruthy();

        const chainConfigsCell = buildCellTreeFromCellArray([chcfg1_ts, chcfg2_ts]);
        const allowedChainIdsCell = encode32BytesArrayToCell(allowedChainIds);
        // 5.3) Собираем в одну tupleCell => ChainConfigUpdate
        const chainConfigUpdateCell_ts = createTupleCell([
            allowedChainIdsCell, // uint256[]
            chainConfigsCell, // ChainConfig[]
        ]);
        const chainConfigUpdateCell_tvm = await encoderSingle.getViewChainConfigUpdateCell(dat);
        expect(areCellTreesEqual(chainConfigUpdateCell_ts, chainConfigUpdateCell_tvm)).toBeTruthy();

        const resCell = await encoderSingle.getEncodeNewConfigs(dat);
        console.log({ resCell });

        // Сравниваем hex-строки
        const resHex = buildString(resCell);
        const expectedHex = formatHexString(encodedData);

        console.log('Ton-encoded:', resHex);
        console.log('Ethers-encoded:', expectedHex);

        expect(resHex).toEqual(expectedHex);
    });

    it('should encode sender, block.chainId, msgsendr and ChainConfigUpdate (uint256[], ChainConfig[]) on TVM', async () => {
        // 1) Описание типов для Ethers:
        //
        //    ChainConfigUpdate = (uint256[], ChainConfig[])
        //    а ChainConfig = (bytes, uint64, uint8, bool)
        //
        // Поэтому для Ethers это выглядит как:
        // "tuple(uint256[], tuple(bytes, uint64, uint8, bool)[])"
        //
        // Имеем *один* входной параметр (кортеж).

        const types = ['bytes', 'uint256', 'bytes', 'tuple(uint256[], tuple(bytes, uint64, uint8, bool)[])'];

        // 2) Определим значения
        //
        // allowedChainIds => массив uint256
        // chainConfigs => массив структур ChainConfig

        const sender = "0x9efe3b3d2c516970b902364444411103d077160d";
        const senderBytes = ethers.getBytes(sender);
        const chainId = 303030n;
        const msgSender = "0x123456790efe3b3d2c516970b902364444411103d077160d";
        const msgSenderBytes = ethers.getBytes(msgSender);


        const allowedChainIds = [1n, 2n];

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

        const values = [
            senderBytes,
            chainId,
            msgSenderBytes,
            [
                allowedChainIds, // uint256[]
                chainConfigsValues, // (bytes, uint64, uint8, bool)[]
            ],
        ];

        // 3) Кодируем данные с помощью ethers
        const encodedData = ethers.AbiCoder.defaultAbiCoder().encode(types, values);
        console.log('Encoded Data (Ethers):', encodedData);
        var dat: RequestToUpdateConfig = {
            $$type: 'RequestToUpdateConfig',
            new_configs: Dictionary.empty(),
        };
        let cfg1: ChainConfig = {
            $$type: 'ChainConfig',
            min_gas_limit: 300_000n, // uint64
            decimals: 18n, // uint8
            paused: true, // bool
            peer_address: beginCell().storeBuffer(Buffer.from(peerAddressHex1, 'hex')).endCell().asSlice(),
        };
        let cfg2: ChainConfig = {
            $$type: 'ChainConfig',
            min_gas_limit: 200_000n, // uint64
            decimals: 10n, // uint8
            paused: false, // bool
            peer_address: beginCell().storeBuffer(Buffer.from(peerAddressHex2, 'hex')).endCell().asSlice(),
        };
        dat.new_configs.set(1n, cfg1);
        dat.new_configs.set(2n, cfg2);

        function encodeChainConfig(peerHex: string, gasLimit: bigint, dec: bigint, paused: boolean): Cell {
            // bytes
            const peerAddressCell = buildCellTreeFromHex(peerHex.replace(/^0x/, ''));
            const gasCell = uintCell(gasLimit);
            const decCell = uintCell(dec);
            const pausedCell = boolCell(paused);
            return createTupleCell([peerAddressCell, gasCell, decCell, pausedCell]);
        }
        const chcfg1_ts = encodeChainConfig('0x' + peerAddressHex1, cfg1.min_gas_limit, cfg1.decimals, cfg1.paused);
        const chcfg1_tvm = await encoderSingle.getViewEncodeChainConfig(
            cfg1.peer_address,
            cfg1.min_gas_limit,
            cfg1.decimals,
            cfg1.paused,
        );
        expect(areCellTreesEqual(chcfg1_tvm, chcfg1_ts)).toBeTruthy();
        const chcfg2_ts = encodeChainConfig('0x' + peerAddressHex2, cfg2.min_gas_limit, cfg2.decimals, cfg2.paused);
        const chcfg2_tvm = await encoderSingle.getViewEncodeChainConfig(
            cfg2.peer_address,
            cfg2.min_gas_limit,
            cfg2.decimals,
            cfg2.paused,
        );
        expect(areCellTreesEqual(chcfg2_tvm, chcfg2_ts)).toBeTruthy();

        const chainConfigsCell = buildCellTreeFromCellArray([chcfg1_ts, chcfg2_ts]);
        const allowedChainIdsCell = encode32BytesArrayToCell(allowedChainIds);
        // 5.3) Собираем в одну tupleCell => ChainConfigUpdate
        const chainConfigUpdateCell_ts = createTupleCell([
            allowedChainIdsCell, // uint256[]
            chainConfigsCell, // ChainConfig[]
        ]);
        const chainConfigUpdateCell_tvm = await encoderSingle.getViewChainConfigUpdateCell(dat);
        expect(areCellTreesEqual(chainConfigUpdateCell_ts, chainConfigUpdateCell_tvm)).toBeTruthy();

        const senderSlice = beginCell().storeBuffer(Buffer.from(senderBytes)).endCell().asSlice();
        const msgSenderSlice = beginCell().storeBuffer(Buffer.from(msgSenderBytes)).endCell().asSlice();
        const resCell = await encoderSingle.getEncodeNewConfigsFull(dat, senderSlice, chainId, msgSenderSlice);
        console.log({ resCell });

        // Сравниваем hex-строки
        const resHex = buildString(resCell);
        const expectedHex = formatHexString(encodedData);

        console.log('Ton-encoded:', resHex);
        console.log('Ethers-encoded:', expectedHex);

        expect(resHex).toEqual(expectedHex);
    });
});
