import type { Address, Hex, PublicClient, WalletClient } from "viem";

// The TFHE module is compiled with 128-bit SIMD. Engines without it reject the
// module at load time, so we probe once and report it only when it is needed.
const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11,
]);

let cached: boolean | undefined;

export function fheSupported() {
  if (cached !== undefined) return cached;
  try {
    cached = typeof WebAssembly !== "undefined" && WebAssembly.validate(SIMD_PROBE);
  } catch {
    cached = false;
  }
  return cached;
}

export const FHE_REQUIREMENT =
  "Your browser appears not to support the security features required by this app. Update your browser or try the app on another device.";

function requireFhe() {
  if (!fheSupported()) throw new Error(FHE_REQUIREMENT);
}

export async function withCoFHE<T>(
  chain: PublicClient,
  wallet: WalletClient,
  work: (client: ReturnType<typeof import("@cofhe/sdk/web").createCofheClient>) => Promise<T>,
): Promise<T> {
  requireFhe();
  const [{ createCofheClient, createCofheConfig }, { arbSepolia }] = await Promise.all([
    import("@cofhe/sdk/web"), import("@cofhe/sdk/chains"),
  ]);
  const client = createCofheClient(createCofheConfig({ supportedChains: [arbSepolia], fheKeyStorage: null }));
  try {
    await client.connect(chain, wallet);
    return await work(client);
  } finally {
    client.disconnect();
  }
}

export async function encryptBet(chain: PublicClient, wallet: WalletClient, market: Address, amount: bigint, yes: boolean) {
  const { Encryptable } = await import("@cofhe/sdk");
  return withCoFHE(chain, wallet, async (client) => {
    const [stake, side, proof] = await client.encryptInputs([Encryptable.uint64(amount), Encryptable.uint64(yes ? 1n : 0n)])
      .setConsumingContract(market).execute();
    return [[stake, side], proof] as const;
  });
}

export async function unsealAmount(chain: PublicClient, wallet: WalletClient, account: Address, handle: Hex) {
  const [{ ACPUtils, ACPScope }, { FheTypes }] = await Promise.all([import("@cofhe/sdk/acps"), import("@cofhe/sdk")]);
  return withCoFHE(chain, wallet, async (client) => {
    const acp = await ACPUtils.createSelfAndSign({
      issuer: account, name: "Eclips private amount", expiration: Math.floor(Date.now() / 1000) + 300, scope: ACPScope.Handles, handles: [handle],
    }, chain, wallet);
    return client.decryptForView(handle, FheTypes.Uint64).withACP(acp).execute();
  });
}
