import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem"; 
import {configVariable, defineConfig} from "hardhat/config";

export default defineConfig({

    verify: {
        etherscan: {
            apiKey: "IGEUX3M4KCNVNG3BUWY5DSVUXSFPPVBEG9",
        },
    },
    plugins: [hardhatToolboxViemPlugin],
    solidity: {
        profiles: {
            default: {
                version: "0.8.28",
            },
            production: {
                version: "0.8.28",
                settings: {
                    optimizer: {
                        enabled: true,
                        runs: 200,
                    },
                },
            },
        },
    },
  networks: {
    hardhatMainnet: {
        type: "edr-simulated",
        chainType: "l1",
    },
    hardhatOp: {
        type: "edr-simulated",
        chainType: "op",
    },
    sepolia: {
        type: "http",
        url: "https://ethereum-sepolia-rpc.publicnode.com",
        accounts: [
            "d4d5f416b6ac7c058697a8741b2926b984f48eb9da964effcf5f1f391cca9da0",
        ],
        chainId: 11155111,
        timeout: 200000,

    },
  },
});

