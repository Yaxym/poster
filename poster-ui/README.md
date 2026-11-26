# Poster UI

Next.js and Web3.js interface for [Poster](../README.md). Connect an EVM wallet on Sepolia to read the existing deployment or configure your own address via [the environment template](.env.example).

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). A wallet signature is required to publish. The app reads messages from the contract's `NewPost` events.