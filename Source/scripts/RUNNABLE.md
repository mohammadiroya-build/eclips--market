# Eclips Market, local preview

Author: Roya

1. Unzip the whole archive and keep the `out` folder next to `scripts`.
2. In a terminal, go to `Runnable` and run (Node.js 20 or newer):

   ```sh
   node scripts/preview.mjs
   ```

3. Open http://127.0.0.1:3000/ in your browser. No npm install is needed.

The dashboard reads the configured Arbitrum Sepolia factory and today's markets from the public RPC. Use a browser wallet on Arbitrum Sepolia for transactions; you need a little Arbitrum Sepolia ETH for gas. The `OwnerTools` folder holds the contract viewer and deploy page and is not part of the public site. You do not have to redeploy anything to use the bundled build.

To point it at another factory or host it somewhere, follow `Source/README.md`. No worker or database is involved.
