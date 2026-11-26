# Poster contract

[Poster.sol](contracts/Poster.sol) emits `NewPost` on every call to `post(content, tag)`. The event stores the sender and message text, plus the indexed tag hash. It has no on-chain list of stored posts.

## Local checks

Use Node.js 22 and run these commands inside `poster-contract`:

```sh
npm ci
npx hardhat test
```

## Deploy to Sepolia

```sh
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat ignition deploy ignition/modules/Poster-deploy.ts --network sepolia
```

Use a dedicated testnet signer with Sepolia ETH. Set `ETHERSCAN_API_KEY` in the keystore only if you want explorer verification. After deployment, set `NEXT_PUBLIC_POSTER_ADDRESS` in the UI environment to the new address.

The repository includes [deployment metadata](ignition/deployments/chain-11155111/deployed_addresses.json) for the original Sepolia contract.