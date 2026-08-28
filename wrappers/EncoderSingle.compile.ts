import { CompilerConfig } from '@ton/blueprint';

export const compile: CompilerConfig = {
    lang: 'tact',
    target: 'contracts/encoder_single.tact',
    options: {
        debug: true,
    },
};
