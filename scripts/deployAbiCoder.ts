import { toNano } from '@ton/core';
import { AbiCoder } from '../wrappers/AbiCoder';
import { compile, NetworkProvider } from '@ton/blueprint';

export async function run(provider: NetworkProvider) {
    const abiCoder = provider.open(
        AbiCoder.createFromConfig(
            {
                id: Math.floor(Math.random() * 10000),
                counter: 0,
            },
            await compile('AbiCoder')
        )
    );

    await abiCoder.sendDeploy(provider.sender(), toNano('0.05'));

    await provider.waitForDeploy(abiCoder.address);

    console.log('ID', await abiCoder.getID());
}
