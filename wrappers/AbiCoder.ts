import {
    Address,
    beginCell,
    Builder,
    Cell,
    Contract,
    contractAddress,
    ContractProvider,
    Dictionary,
    DictionaryValue,
    Sender,
    SendMode,
    Slice,
    TupleBuilder,
    TupleReader,
} from '@ton/core';

export type AbiCoderConfig = {
    id: number;
    counter: number;
};

export function abiCoderConfigToCell(config: AbiCoderConfig): Cell {
    return beginCell().storeUint(config.id, 32).storeUint(config.counter, 32).endCell();
}

export const Opcodes = {
    increase: 0x7e8764ef,
};

export type ChainConfig = {
    $$type: 'ChainConfig';
    min_gas_limit: bigint;
    decimals: bigint;
    paused: boolean;
    peer_address: Slice;
};

export function storeChainConfig(src: ChainConfig) {
    return (builder: Builder) => {
        let b_0 = builder;
        b_0.storeUint(src.min_gas_limit, 64);
        b_0.storeUint(src.decimals, 8);
        b_0.storeBit(src.paused);
        b_0.storeBuilder(src.peer_address.asBuilder());
    };
}

export function loadChainConfig(slice: Slice) {
    let sc_0 = slice;
    let _min_gas_limit = sc_0.loadUintBig(64);
    let _decimals = sc_0.loadUintBig(8);
    let _paused = sc_0.loadBit();
    let _peer_address = sc_0;
    return {
        $$type: 'ChainConfig' as const,
        min_gas_limit: _min_gas_limit,
        decimals: _decimals,
        paused: _paused,
        peer_address: _peer_address,
    };
}

export type RequestToUpdateConfig = {
    $$type: 'RequestToUpdateConfig';
    new_configs: Dictionary<bigint, ChainConfig>;
};

export function storeRequestToUpdateConfig(src: RequestToUpdateConfig) {
    return (builder: Builder) => {
        let b_0 = builder;
        b_0.storeDict(src.new_configs, Dictionary.Keys.BigUint(256), dictValueParserChainConfig());
    };
}

function dictValueParserChainConfig(): DictionaryValue<ChainConfig> {
    return {
        serialize: (src, builder) => {
            builder.storeRef(beginCell().store(storeChainConfig(src)).endCell());
        },
        parse: (src) => {
            return loadChainConfig(src.loadRef().beginParse());
        },
    };
}
function loadGetterTupleDeployTokenData(source: TupleReader) {
    const _owner = source.readCell().asSlice();
    const _name = source.readString();
    const _symbol = source.readString();
    const _decimals = source.readBigNumber();
    const _initialSupply = source.readBigNumber();
    const _mintedAmountToOwner = source.readBigNumber();
    const _pureToken = source.readBoolean();
    const _mintable = source.readBoolean();
    const _globalBurnable = source.readBoolean();
    const _onlyRoleBurnable = source.readBoolean();
    const _feeModule = source.readBoolean();
    const _router = source.readCell().asSlice();
    const _chainConfigs = Dictionary.loadDirect(
        Dictionary.Keys.BigUint(256),
        dictValueParserChainConfig(),
        source.readCellOpt(),
    );
    const _salt = source.readBigNumber();
    return {
        $$type: 'DeployTokenData' as const,
        owner: _owner,
        name: _name,
        symbol: _symbol,
        decimals: _decimals,
        initialSupply: _initialSupply,
        mintedAmountToOwner: _mintedAmountToOwner,
        pureToken: _pureToken,
        mintable: _mintable,
        globalBurnable: _globalBurnable,
        onlyRoleBurnable: _onlyRoleBurnable,
        feeModule: _feeModule,
        router: _router,
        chainConfigs: _chainConfigs,
        salt: _salt,
    };
}

function loadGetterTupleDeployConnectorData(source: TupleReader) {
    const _owner = source.readCell().asSlice();
    const _underlyingToken = source.readCell().asSlice();
    const _feeModule = source.readBoolean();
    const _router = source.readCell().asSlice();
    const _chainConfigs = Dictionary.loadDirect(
        Dictionary.Keys.BigUint(256),
        dictValueParserChainConfig(),
        source.readCellOpt(),
    );
    const _salt = source.readBigNumber();
    return {
        $$type: 'DeployConnectorData' as const,
        owner: _owner,
        underlyingToken: _underlyingToken,
        feeModule: _feeModule,
        router: _router,
        chainConfigs: _chainConfigs,
        salt: _salt,
    };
}

export class AbiCoder implements Contract {
    constructor(
        readonly address: Address,
        readonly init?: { code: Cell; data: Cell },
    ) {}

    static createFromAddress(address: Address) {
        return new AbiCoder(address);
    }

    static createFromConfig(config: AbiCoderConfig, code: Cell, workchain = 0) {
        const data = abiCoderConfigToCell(config);
        const init = { code, data };
        return new AbiCoder(contractAddress(workchain, init), init);
    }

    async sendDeploy(provider: ContractProvider, via: Sender, value: bigint) {
        await provider.internal(via, {
            value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell().endCell(),
        });
    }

    async sendIncrease(
        provider: ContractProvider,
        via: Sender,
        opts: {
            increaseBy: number;
            value: bigint;
            queryID?: number;
        },
    ) {
        await provider.internal(via, {
            value: opts.value,
            sendMode: SendMode.PAY_GAS_SEPARATELY,
            body: beginCell()
                .storeUint(Opcodes.increase, 32)
                .storeUint(opts.queryID ?? 0, 64)
                .storeUint(opts.increaseBy, 32)
                .endCell(),
        });
    }

    async getCounter(provider: ContractProvider) {
        const result = await provider.get('get_counter', []);
        return result.stack.readNumber();
    }

    async getID(provider: ContractProvider) {
        const result = await provider.get('get_id', []);
        return result.stack.readNumber();
    }

    /*async getEncodeView(
        provider: ContractProvider,
        values: Dictionary<bigint, Cell>,
        types: Dictionary<bigint, bigint>,
    ) {
        let builder = new TupleBuilder();
        builder.writeCell(
            values.size > 0
                ? beginCell().storeDictDirect(values, Dictionary.Keys.BigInt(257), Dictionary.Values.Cell()).endCell()
                : null,
        );
        builder.writeCell(
            types.size > 0
                ? beginCell()
                      .storeDictDirect(types, Dictionary.Keys.BigInt(257), Dictionary.Values.BigInt(257))
                      .endCell()
                : null,
        );
        let source = (await provider.get('get_encoded', builder.build())).stack;
        let result = source.readCell();
        return result;
    }*/
    async getEncodedAsCell(
        provider: ContractProvider,
        values: Dictionary<bigint, Cell>,
        types: Dictionary<bigint, bigint>,
        typles: Dictionary<bigint, Cell>,
    ) {
        let builder = new TupleBuilder();
        builder.writeCell(
            values.size > 0
                ? beginCell().storeDictDirect(values, Dictionary.Keys.BigInt(257), Dictionary.Values.Cell()).endCell()
                : null,
        );
        builder.writeCell(
            types.size > 0
                ? beginCell()
                      .storeDictDirect(types, Dictionary.Keys.BigInt(257), Dictionary.Values.BigInt(257))
                      .endCell()
                : null,
        );
        builder.writeCell(
            typles.size > 0
                ? beginCell().storeDictDirect(typles, Dictionary.Keys.BigInt(257), Dictionary.Values.Cell()).endCell()
                : null,
        );
        let source = (await provider.get('get_encoded', builder.build())).stack;
        let result = source.readCell();
        return result;
    }

    async getDecodedAsMap(
        provider: ContractProvider,
        data: Cell,
        types: Dictionary<bigint, bigint>,
        typles: Dictionary<bigint, Cell>,
    ) {
        let builder = new TupleBuilder();
        builder.writeCell(data);
        builder.writeCell(
            types.size > 0
                ? beginCell()
                      .storeDictDirect(types, Dictionary.Keys.BigInt(257), Dictionary.Values.BigInt(257))
                      .endCell()
                : null,
        );
        builder.writeCell(
            typles.size > 0
                ? beginCell().storeDictDirect(typles, Dictionary.Keys.BigInt(257), Dictionary.Values.Cell()).endCell()
                : null,
        );
        let source = (await provider.get('get_decoded', builder.build())).stack;
        let result = Dictionary.loadDirect(Dictionary.Keys.BigInt(257), Dictionary.Values.Cell(), source.readCellOpt());
        return result;
    }
    async getConfigDecode(provider: ContractProvider, data: Cell) {
        let builder = new TupleBuilder();
        builder.writeCell(data);
        let source = (await provider.get('test_decode_of_update_configs', builder.build())).stack;
        let result = Dictionary.loadDirect(
            Dictionary.Keys.BigUint(256),
            Dictionary.Values.Cell(),
            source.readCellOpt(),
        );
        return result;
    }
    async getChainConfigTypeCell(provider: ContractProvider) {
        let builder = new TupleBuilder();
        let source = (await provider.get('get_view_chain_config_type_description', builder.build())).stack;
        let result = source.readCellOpt();
        return result;
    }
    async getChainConfigUpdateTypeCell(provider: ContractProvider) {
        let builder = new TupleBuilder();
        let source = (await provider.get('get_view_chain_config_update_type_description', builder.build())).stack;
        let result = source.readCellOpt();
        return result;
    }
    async getViewCreateType(
        provider: ContractProvider,
        baseType: bigint,
        baseTypeSize: bigint,
        arrayModifier: bigint,
        arraySize: bigint,
    ) {
        let builder = new TupleBuilder();
        builder.writeNumber(baseType);
        builder.writeNumber(baseTypeSize);
        builder.writeNumber(arrayModifier);
        builder.writeNumber(arraySize);
        let source = (await provider.get('get_view_create_type', builder.build())).stack;
        let result = source.readBigNumber();
        return result;
    }

    async getViewBaseType(provider: ContractProvider, flags: bigint) {
        let builder = new TupleBuilder();
        builder.writeNumber(flags);
        let source = (await provider.get('get_view_base_type', builder.build())).stack;
        let result = source.readBigNumber();
        return result;
    }

    async getViewBaseTypeSize(provider: ContractProvider, flags: bigint) {
        let builder = new TupleBuilder();
        builder.writeNumber(flags);
        let source = (await provider.get('get_view_base_type_size', builder.build())).stack;
        let result = source.readBigNumber();
        return result;
    }

    async getViewArraySize(provider: ContractProvider, flags: bigint) {
        let builder = new TupleBuilder();
        builder.writeNumber(flags);
        let source = (await provider.get('get_view_array_size', builder.build())).stack;
        let result = source.readBigNumber();
        return result;
    }

    async getViewArrayModifier(provider: ContractProvider, flags: bigint) {
        let builder = new TupleBuilder();
        builder.writeNumber(flags);
        let source = (await provider.get('get_view_array_modifier', builder.build())).stack;
        let result = source.readBigNumber();
        return result;
    }

    async getViewEncodeChainConfig(
        provider: ContractProvider,
        peer_address: Slice,
        min_gas_limit: bigint,
        decimals: bigint,
        paused: boolean,
    ) {
        let builder = new TupleBuilder();
        builder.writeSlice(peer_address.asCell());
        builder.writeNumber(min_gas_limit);
        builder.writeNumber(decimals);
        builder.writeBoolean(paused);
        let source = (await provider.get('get_view_encode_chain_config', builder.build())).stack;
        let result = source.readCell();
        return result;
    }

    async getViewChainConfigUpdateCell(provider: ContractProvider, data: RequestToUpdateConfig) {
        let builder = new TupleBuilder();
        builder.writeCell(
            beginCell()
                .storeDictDirect(data.new_configs, Dictionary.Keys.BigUint(256), dictValueParserChainConfig())
                .endCell(),
        );
        let source = (await provider.get('get_view_chain_config_update_cell', builder.build())).stack;
        let result = source.readCell();
        return result;
    }

    async getEncodeNewConfigs(provider: ContractProvider, data: RequestToUpdateConfig) {
        let builder = new TupleBuilder();
        builder.writeCell(
            beginCell()
                .storeDictDirect(data.new_configs, Dictionary.Keys.BigUint(256), dictValueParserChainConfig())
                .endCell(),
        );
        let source = (await provider.get('get_encode_new_configs', builder.build())).stack;
        let result = source.readCell();
        return result;
    }

    async getEncodeNewConfigsFull(
        provider: ContractProvider,
        data: RequestToUpdateConfig,
        sender: Slice,
        chainId: bigint,
        msgSender: Slice,
    ) {
        let builder = new TupleBuilder();
        builder.writeSlice(sender);
        builder.writeNumber(chainId);
        builder.writeSlice(msgSender);
        builder.writeCell(
            beginCell()
                .storeDictDirect(data.new_configs, Dictionary.Keys.BigUint(256), dictValueParserChainConfig())
                .endCell(),
        );
        let source = (await provider.get('get_encode_new_configs_full', builder.build())).stack;
        let result = source.readCell();
        return result;
    }

    async getViewGetDeployTokenDataTypeDescription(provider: ContractProvider) {
        const builder = new TupleBuilder();
        const source = (await provider.get('view_get_deploy_token_data_type_description', builder.build())).stack;
        const result = source.readCell();
        return result;
    }

    async getDecodeTokenDataasCell(provider: ContractProvider, data: Cell) {
        const builder = new TupleBuilder();
        builder.writeCell(data);
        const source = (await provider.get('decode_token_dataas_cell', builder.build())).stack;
        const result = source.readCell();
        return result;
    }

    async getDecodeTokenDataas(provider: ContractProvider, data: Cell) {
        const builder = new TupleBuilder();
        builder.writeCell(data);
        const source = (await provider.get('decode_token_dataas_view', builder.build())).stack;
        const result = loadGetterTupleDeployTokenData(source);
        return result;
    }

    async getViewGetDeployConnectorDataTypeDescription(provider: ContractProvider) {
        const builder = new TupleBuilder();
        const source = (await provider.get('view_get_deploy_connector_data_type_description', builder.build())).stack;
        const result = source.readCell();
        return result;
    }

    async getDecodeConnectorDataasCell(provider: ContractProvider, data: Cell) {
        const builder = new TupleBuilder();
        builder.writeCell(data);
        const source = (await provider.get('decode_connector_dataas_cell', builder.build())).stack;
        const result = source.readCell();
        return result;
    }

    async getDecodeConnectorDataas(provider: ContractProvider, data: Cell) {
        const builder = new TupleBuilder();
        builder.writeCell(data);
        const source = (await provider.get('decode_connector_dataas_view', builder.build())).stack;
        const result = loadGetterTupleDeployConnectorData(source);
        return result;
    }
}
