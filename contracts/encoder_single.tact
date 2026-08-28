import "@stdlib/deploy";
import "./abi_encode.tact";
import "./abi_decode.tact";
struct ChainConfig {
    min_gas_limit: Int as uint64; // the amount of gas required to execute {UTSBase.redeem} function on the destination chain
    decimals: Int as uint8; // connected {peerAddress} decimals on the destination chain
    paused: Bool; // flag indicating whether current contract is paused for sending/receiving messages from the connected {peerAddress}
    peer_address: Slice as remaining; // connected {UTSToken} or {UTSConnector} contract address on the destination chain
}
struct RequestToUpdateConfig {
    new_configs: map<Int as uint256, ChainConfig>;
}
struct DeployTokenData {
    owner: Slice; // the address of the initial {AccessControl.DEFAULT_ADMIN_ROLE}
    name: String; // the {ERC20.name} of the {UTSToken} token
    symbol: String; // the {ERC20.symbol} of the {UTSToken} token
    decimals: Int as uint8; // the {ERC20.decimals} of the {UTSToken} token
    initialSupply: Int as uint256; // total initial {UTSToken} supply to mint
    mintedAmountToOwner: Int as uint256; // initial {UTSToken} supply to mint to {owner} balance
    pureToken: Bool; // flag indicating whether the {UTSToken} is use lock/unlock or mint/burn mechanism for bridging
    mintable: Bool; // flag indicating whether {owner} can mint an unlimited amount of {UTSToken} tokens
    globalBurnable: Bool; // flag indicating whether the {UTSToken} is globally burnable by anyone
    onlyRoleBurnable: Bool; // flag indicating whether only addresses with the {AccessControl.BURNER_ROLE} can burn tokens
    feeModule: Bool; // flag indicating whether the {UTSToken} is supports the fee deducting for bridging
    router: Slice; // the address of the authorized {UTSRouter}
    chainConfigs: map<Int as uint256, ChainConfig>; // {ChainConfig} settings for the corresponding {allowedChainIds}
    salt: Int as uint256; // value used for precalculation of {UTSToken} contract address
}
struct DeployConnectorData {
    owner: Slice; // the address of the initial {AccessControl.DEFAULT_ADMIN_ROLE}
    underlyingToken: Slice; // underlying ERC20 token address
    feeModule: Bool; // flag indicating whether the {UTSConnector} is supports the fee deducting for bridging
    router: Slice; // the address of the authorized {UTSRouter}
    chainConfigs: map<Int as uint256, ChainConfig>; // {ChainConfig} settings for the corresponding {allowedChainIds}
    salt: Int as uint256; // value used for precalculation of {UTSConnector} contract address
}
//const UINT256:Int = 65537;
const BYTES: Int = 7;
//const STRING: Int = 6;
const BYTES1: Int = 259;
const UINT8: Int = 2049;
const UINT64: Int = 16385;
const UINT256: Int = 65537;
//const BOOL: Int = 5;
const BYTES32: Int = 8195;
const DYNAMIC_CHAIN_CONFIG: Int = 262177;
const DYNAMIC_UINT256_ARRAY: Int = 327681;
const CHAIN_CONFIG_TYPE_ID: Int = 33;
const CHAIN_CONFIG_UPDATE_TYPE_ID: Int = 34;
const DEPLOY_TOKEN_DATA_TYPE_ID: Int = 44;
const DEPLOY_CONNECTOR_DATA_TYPE_ID: Int = 45;

fun createType(baseType: Int, baseTypeSize: Int, arrayModifier: Int, arraySize: Int): Int {
    return
        (((baseType &
        BASE_TYPE_MASK) |
        ((baseTypeSize &
        0x1FF) <<
        BASE_TYPE_SIZE_SHIFT)) |
        ((arrayModifier &
        0x3) <<
        ARRAY_MODIFIER_SHIFT)) |
        ((arraySize &
        0x1FFF) <<
        ARRAY_SIZE_SHIFT);
}

contract EncoderSingle with Deployable {
    override const storageReserve: Int = ton("0.02");

    get fun encodedAsCell(values: map<Int, Cell>, types: map<Int, Int>, typles: map<Int, Cell>): Cell {
        return encode(values, types, typles).data;
    }

    get fun decodedAsMap(data: Cell, types: map<Int, Int>, typles: map<Int, Cell>): map<Int, Cell> {
        return decode(data, types, typles).items;
    }

    get fun viewCreateType(baseType: Int, baseTypeSize: Int, arrayModifier: Int, arraySize: Int): Int {
        return createType(baseType, baseTypeSize, arrayModifier, arraySize);
    }

    get fun viewBaseType(flags: Int): Int {
        return getBaseType(flags);
    }

    get fun viewBaseTypeSize(flags: Int): Int {
        return getBaseTypeSize(flags);
    }

    get fun viewArraySize(flags: Int): Int {
        return getArraySize(flags);
    }

    get fun viewArrayModifier(flags: Int): Int {
        return getArrayModifier(flags);
    }
    //====ниже функции для ончейн енкода чейнконфига
    // Функция для построения дерева из массива ячеек

    fun build_cell_tree_from_cell_array(cells: map<Int, Cell>): Cell {
        let current = cells.get(0);
        let next = cells.get(1);
        if (current == null) {
            // Если массив пуст, возвращаем пустую ячейку
            return beginCell().endCell();
        }
        if (next == null) {
            // Если только одна ячейка, строим корневую ячейку с двумя ссылками:
            // Первая ссылка на первую ячейку, вторая ссылка пустая
            return beginCell().storeRef(current!!).storeRef(beginCell().endCell()).endCell();
        } else {
            // Если больше одной ячейки, строим вторую ссылку рекурсивно
            let secondRefCell = self.build_nested_cell_structure(cells, 1);
            return beginCell().storeRef(current!!).storeRef(secondRefCell).endCell();
        }
    }

    // Рекурсивная функция для построения вложенной структуры

    fun build_nested_cell_structure(cells: map<Int, Cell>, idx: Int): Cell {
        let current = cells.get(idx);
        let next = cells.get(idx + 1);
        if (current == null) {
            return beginCell().endCell();
        }
        if (next == null) {
            // Если последняя ячейка, возвращаем ячейку с одной ссылкой
            return beginCell().storeRef(current!!).endCell();
        } else {
            // Иначе строим рекурсивно следующую ячейку
            let nextCell = self.build_nested_cell_structure(cells, idx + 1);
            return beginCell().storeRef(current!!).storeRef(nextCell).endCell();
        }
    }

    get fun view_encode_chain_config(peer_address: Slice, min_gas_limit: Int, decimals: Int, paused: Bool): Cell {
        return self.encode_chain_config(peer_address, min_gas_limit, decimals, paused);
    }

    fun split_slice_to_cell_tree(s: Slice): Cell {
        let len = s.bits();
        if (len <= 256) {
            return beginCell().storeSlice(s.loadBits(len)).endCell();
        }
        let first = s.loadBits(256);
        return beginCell().storeSlice(first).storeRef(self.split_slice_to_cell_tree(s)).endCell();
    }

    fun encode_chain_config(peer_address: Slice, min_gas_limit: Int, decimals: Int, paused: Bool): Cell {
        let peerAddressCell = self.split_slice_to_cell_tree(peer_address);
        let gasCell = beginCell().storeUint(min_gas_limit, 256).endCell();
        let decCell = beginCell().storeUint(decimals, 256).endCell();
        let pausedCell = beginCell().storeUint(paused ? 1 : 0, 256).endCell();
        let cells: map<Int, Cell> = emptyMap();
        cells.set(0, peerAddressCell);
        cells.set(1, gasCell);
        cells.set(2, decCell);
        cells.set(3, pausedCell);
        return createTupleCell(0, cells);
    }

    fun get_chain_config_type_description(): Cell {
        return
            beginCell().storeRef(beginCell().storeUint(BYTES, 32).endCell() // описание для структуры ChainConfig = (bytes, uint64, uint8, bool)
            ).storeRef(beginCell().storeRef(beginCell().storeUint(UINT64, 32).endCell()
                ).storeRef(beginCell().storeRef(beginCell().storeUint(UINT8, 32).endCell()
                    ).storeRef(beginCell().storeRef(beginCell().storeUint(BOOL, 32).endCell()).endCell()).endCell()
                ).endCell()
            ).endCell();
    }

    fun get_chain_config_update_type_desc(): Cell {
        return
            beginCell().storeRef(beginCell().storeUint(DYNAMIC_UINT256_ARRAY, 32).endCell()
            ).storeRef(beginCell().storeRef(beginCell().storeUint(DYNAMIC_CHAIN_CONFIG, 32).endCell()).endCell()
            ).endCell();
    }

    get fun view_chain_config_update_cell(data: RequestToUpdateConfig): Cell {
        let temp: map<Int, Cell> = emptyMap();
        let chcfgarr: map<Int, Cell> = emptyMap();
        let i = 0;
        foreach (key, value in data.new_configs) {
            let encoded = self.encode_chain_config(value.peer_address,
                value.min_gas_limit,
                value.decimals,
                value.paused
            );
            chcfgarr.set(i, encoded);
            temp.set(i, beginCell().storeUint(key, 256).endCell());
            i += 1;
        }
        let chain_ids_dyn_arr = buildLinkedList(0, temp);
        let chk = self.build_cell_tree_from_cell_array(chcfgarr);
        let cells: map<Int, Cell> = emptyMap();
        cells.set(0, chain_ids_dyn_arr);
        cells.set(1, chk);
        return createTupleCell(0, cells);
    }

    get fun encode_new_configs(data: RequestToUpdateConfig): Cell {
        let temp: map<Int, Cell> = emptyMap();
        let chcfgarr: map<Int, Cell> = emptyMap();
        let i = 0;
        foreach (key, value in data.new_configs) {
            let encoded = self.encode_chain_config(value.peer_address,
                value.min_gas_limit,
                value.decimals,
                value.paused
            );
            chcfgarr.set(i, encoded);
            temp.set(i, beginCell().storeUint(key, 256).endCell());
            i += 1;
        }
        let chain_ids_dyn_arr = buildLinkedList(0, temp);
        let chk = self.build_cell_tree_from_cell_array(chcfgarr);
        let cells: map<Int, Cell> = emptyMap();
        cells.set(0, chain_ids_dyn_arr);
        cells.set(1, chk);
        let chainConfigUpdateCell = createTupleCell(0, cells);
        let tuples: map<Int, Cell> = emptyMap();
        tuples.set(CHAIN_CONFIG_TYPE_ID, self.get_chain_config_type_description());
        tuples.set(CHAIN_CONFIG_UPDATE_TYPE_ID, self.get_chain_config_update_type_desc());
        let values: map<Int, Cell> = emptyMap();
        let types: map<Int, Int> = emptyMap();
        values.set(0, chainConfigUpdateCell);
        types.set(0, CHAIN_CONFIG_UPDATE_TYPE_ID);
        return encode(values, types, tuples).data;
    }
    //далее функция для енкода токендаты

    get fun view_get_deploy_token_data_type_description(): Cell {
        return self.get_deploy_token_data_type_description();
    }

    fun get_deploy_token_data_type_description(): Cell {
        return
            beginCell().storeRef(beginCell().storeUint(BYTES, 32).endCell()
            ).storeRef(beginCell().storeRef(beginCell().storeUint(STRING, 32).endCell()
                ).storeRef(beginCell().storeRef(beginCell().storeUint(STRING, 32).endCell()
                    ).storeRef(beginCell().storeRef(beginCell().storeUint(UINT8, 32).endCell()
                        ).storeRef(beginCell().storeRef(beginCell().storeUint(UINT256, 32).endCell()
                            ).storeRef(beginCell().storeRef(beginCell().storeUint(UINT256, 32).endCell()
                                ).storeRef(beginCell().storeRef(beginCell().storeUint(BOOL, 32).endCell()
                                    ).storeRef(beginCell().storeRef(beginCell().storeUint(BOOL, 32).endCell()
                                        ).storeRef(beginCell().storeRef(beginCell().storeUint(BOOL, 32).endCell()
                                            ).storeRef(beginCell().storeRef(beginCell().storeUint(BOOL, 32).endCell()
                                                ).storeRef(beginCell().storeRef(beginCell().storeUint(BOOL,
                                                            32
                                                        ).endCell()
                                                    ).storeRef(beginCell().storeRef(beginCell().storeUint(BYTES,
                                                                32
                                                            ).endCell()
                                                        ).storeRef(beginCell().storeRef(beginCell().storeUint(DYNAMIC_UINT256_ARRAY,
                                                                    32
                                                                ).endCell()
                                                            ).storeRef(beginCell().storeRef(beginCell().storeUint(DYNAMIC_CHAIN_CONFIG,
                                                                        32
                                                                    ).endCell()
                                                                ).storeRef(beginCell().storeRef(beginCell().storeUint(BYTES32,
                                                                            32
                                                                        ).endCell()
                                                                    ).endCell()
                                                                ).endCell()
                                                            ).endCell()
                                                        ).endCell()
                                                    ).endCell()
                                                ).endCell()
                                            ).endCell()
                                        ).endCell()
                                    ).endCell()
                                ).endCell()
                            ).endCell()
                        ).endCell()
                    ).endCell()
                ).endCell()
            ).endCell();
    }

    get fun decode_token_dataas_cell(data: Cell): Cell {
        let types: map<Int, Int> = emptyMap();
        let tuples: map<Int, Cell> = emptyMap();
        tuples.set(CHAIN_CONFIG_TYPE_ID, self.get_chain_config_type_description());
        tuples.set(DEPLOY_TOKEN_DATA_TYPE_ID, self.get_deploy_token_data_type_description());
        types.set(0, DEPLOY_TOKEN_DATA_TYPE_ID);
        return decode(data, types, tuples).items.get(0)!!;
    }

    fun cell_tree_to_slice(c: Cell): Slice {
        let res = c.asSlice();
        let r = beginCell().storeSlice(res.loadBits(res.bits()));
        if (res.refs() > 0) {
            r = r.storeSlice(self.cell_tree_to_slice(res.loadRef()));
        }
        return r.endCell().asSlice();
    }

    fun listToMap(c: Cell): map<Int as uint256, Int as uint256> {
        let current: Cell? = c;
        let temp: map<Int as uint256, Int as uint256> = emptyMap();
        let i = 0;
        while (current != null) {
            let t = current.asSlice();
            temp.set(i, t.loadUint(256));
            i += 1;
            current = t.refs() > 0 ? t.loadRef() : null;
        }
        return temp;
    }

    fun decodeChainConfigList(c: Cell): map<Int as uint256, ChainConfig> {
        let current: Cell? = c;
        let temp: map<Int as uint256, ChainConfig> = emptyMap();
        let i = 0;
        while (current != null) {
            let t = current.asSlice();
            temp.set(i, self.decode_chain_config(t.loadRef()));
            i += 1;
            current = t.refs() > 0 ? t.loadRef() : null;
        }
        return temp;
    }

    fun decode_chain_config(c: Cell): ChainConfig {
        let res = c.asSlice();
        let peer_cell = res.loadRef();
        let peer_address: Slice = self.cell_tree_to_slice(peer_cell);
        let next = res.loadRef().asSlice();
        let min_gas_limit: Int = next.loadRef().asSlice().loadUint(64);
        next = next.loadRef().asSlice();
        let decimals: Int = next.loadRef().asSlice().loadUint(8);
        next = next.loadRef().asSlice();
        let paused: Bool = next.loadRef().asSlice().loadBool();
        return
            ChainConfig{min_gas_limit: min_gas_limit, decimals: decimals, paused: paused, peer_address: peer_address};
    }

    get fun decode_token_dataas(data: Cell): DeployTokenData {
        let types: map<Int, Int> = emptyMap();
        let tuples: map<Int, Cell> = emptyMap();
        tuples.set(CHAIN_CONFIG_TYPE_ID, self.get_chain_config_type_description());
        tuples.set(DEPLOY_TOKEN_DATA_TYPE_ID, self.get_deploy_token_data_type_description());
        types.set(0, DEPLOY_TOKEN_DATA_TYPE_ID);
        let res = decode(data, types, tuples).items.get(0)!!.asSlice();
        let owner_cell = res.loadRef();
        let owner: Slice = self.cell_tree_to_slice(owner_cell);
        let next = res.loadRef().asSlice();
        let name = self.cell_tree_to_slice(next.loadRef()).asString();
        next = next.loadRef().asSlice();
        let symbol = self.cell_tree_to_slice(next.loadRef()).asString();
        next = next.loadRef().asSlice();
        let decimals = next.loadRef().asSlice().loadUint(8);
        next = next.loadRef().asSlice();
        let initialSupply = next.loadRef().asSlice().loadUint(256);
        next = next.loadRef().asSlice();
        let mintedAmountToOwner = next.loadRef().asSlice().loadUint(256);
        next = next.loadRef().asSlice();
        let pureToken = next.loadRef().asSlice().loadBool();
        next = next.loadRef().asSlice();
        let mintable = next.loadRef().asSlice().loadBool();
        next = next.loadRef().asSlice();
        let globalBurnable = next.loadRef().asSlice().loadBool();
        next = next.loadRef().asSlice();
        let onlyRoleBurnable = next.loadRef().asSlice().loadBool();
        next = next.loadRef().asSlice();
        let feeModule = next.loadRef().asSlice().loadBool();
        next = next.loadRef().asSlice();
        let router = self.cell_tree_to_slice(next.loadRef());
        next = next.loadRef().asSlice();
        let allowedChainIds = self.listToMap(next.loadRef());
        next = next.loadRef().asSlice();
        let chainConfigsM = self.decodeChainConfigList(next.loadRef());
        let chainConfigs: map<Int as uint256, ChainConfig> = emptyMap();
        foreach (k, cfg in chainConfigsM) {
            chainConfigs.set(allowedChainIds.get(k)!!, cfg);
        }
        next = next.loadRef().asSlice();
        let salt = next.loadRef().asSlice().loadUint(256);
        return
            DeployTokenData{
                owner,
                name,
                symbol,
                decimals,
                initialSupply,
                mintedAmountToOwner,
                pureToken,
                mintable,
                globalBurnable,
                onlyRoleBurnable,
                feeModule,
                router,
                chainConfigs,
                salt
            };
    }

    //ниже функции для декода деплоя коннектора

    get fun view_get_deploy_connector_data_type_description(): Cell {
        return self.get_deploy_connector_data_type_description();
    }

    fun get_deploy_connector_data_type_description(): Cell {
        return
            beginCell().storeRef(beginCell().storeUint(BYTES, 32).endCell()
            ).storeRef(beginCell().storeRef(beginCell().storeUint(BYTES, 32).endCell()
                ).storeRef(beginCell().storeRef(beginCell().storeUint(BOOL, 32).endCell()
                    ).storeRef(beginCell().storeRef(beginCell().storeUint(BYTES, 32).endCell()
                        ).storeRef(beginCell().storeRef(beginCell().storeUint(DYNAMIC_UINT256_ARRAY, 32).endCell()
                            ).storeRef(beginCell().storeRef(beginCell().storeUint(DYNAMIC_CHAIN_CONFIG, 32).endCell()
                                ).storeRef(beginCell().storeRef(beginCell().storeUint(BYTES32, 32).endCell()).endCell()
                                ).endCell()
                            ).endCell()
                        ).endCell()
                    ).endCell()
                ).endCell()
            ).endCell();
    }

    get fun decode_connector_dataas_cell(data: Cell): Cell {
        let types: map<Int, Int> = emptyMap();
        let tuples: map<Int, Cell> = emptyMap();
        tuples.set(CHAIN_CONFIG_TYPE_ID, self.get_chain_config_type_description());
        tuples.set(DEPLOY_CONNECTOR_DATA_TYPE_ID, self.get_deploy_connector_data_type_description());
        types.set(0, DEPLOY_CONNECTOR_DATA_TYPE_ID);
        return decode(data, types, tuples).items.get(0)!!;
    }

    get fun decode_connector_dataas(data: Cell): DeployConnectorData {
        let types: map<Int, Int> = emptyMap();
        let tuples: map<Int, Cell> = emptyMap();
        tuples.set(CHAIN_CONFIG_TYPE_ID, self.get_chain_config_type_description());
        tuples.set(DEPLOY_CONNECTOR_DATA_TYPE_ID, self.get_deploy_connector_data_type_description());
        types.set(0, DEPLOY_CONNECTOR_DATA_TYPE_ID);
        let res = decode(data, types, tuples).items.get(0)!!.asSlice();
        let owner_cell = res.loadRef();
        let owner: Slice = self.cell_tree_to_slice(owner_cell);
        let next = res.loadRef().asSlice();
        let underlyingToken = self.cell_tree_to_slice(next.loadRef());
        next = next.loadRef().asSlice();
        let feeModule = next.loadRef().asSlice().loadBool();
        next = next.loadRef().asSlice();
        let router = self.cell_tree_to_slice(next.loadRef());
        next = next.loadRef().asSlice();
        let allowedChainIds = self.listToMap(next.loadRef());
        next = next.loadRef().asSlice();
        let chainConfigsM = self.decodeChainConfigList(next.loadRef());
        let chainConfigs: map<Int as uint256, ChainConfig> = emptyMap();
        foreach (k, cfg in chainConfigsM) {
            chainConfigs.set(allowedChainIds.get(k)!!, cfg);
        }
        next = next.loadRef().asSlice();
        let salt = next.loadRef().asSlice().loadUint(256);
        return DeployConnectorData{owner, underlyingToken, feeModule, router, chainConfigs, salt};
    }

    ///ниже декод екзекута с деплоймент роутера

    get fun decodeDeploymentRouterExecute(data: Cell): map<Int, Cell> {
        let types: map<Int, Int> = emptyMap();
        let tuples: map<Int, Cell> = emptyMap();
        types.set(0, BOOL);
        types.set(1, BYTES);
        types.set(2, BYTES);
        return decode(data, types, tuples).items;
    }

    //ниже енкод внутреннего екзекута

    get fun encodeInnerExecute(isConnector: Bool, sender: Cell, params: Cell): Cell {
        let types: map<Int, Int> = emptyMap();
        let values: map<Int, Cell> = emptyMap();
        let tuples: map<Int, Cell> = emptyMap();
        values.set(0, beginCell().storeUint(isConnector ? 1 : 0, 256).endCell());
        types.set(0, BOOL);
        values.set(1, sender);
        types.set(1, BYTES);
        values.set(2, params);
        types.set(2, BYTES);
        return encode(values, types, tuples).data;
    }

    get fun encodeFullExecute(factory: Cell, msgType: Int, paramsInner: Cell): Cell {
        let types: map<Int, Int> = emptyMap();
        let values: map<Int, Cell> = emptyMap();
        let tuples: map<Int, Cell> = emptyMap();
        values.set(0, factory);
        types.set(0, BYTES);
        values.set(1, beginCell().storeUint(msgType, 8).endCell());
        types.set(1, BYTES1);
        values.set(2, paramsInner);
        types.set(2, BYTES);
        return encode(values, types, tuples).data;
    }
}