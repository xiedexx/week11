// Неделя 11: свои тестовые токены, CLMM-пул Raydium в devnet и позиция с моего кошелька.
//
//  1. создаёт TOKEN_A и TOKEN_B (6 знаков) и выпускает по 1 000 000 себе;
//  2. создаёт пул Raydium CLMM TOKEN_A / TOKEN_B со стартовой ценой 1;
//  3. открывает позицию в диапазоне 0.9 – 1.1 (±10% от цены) — в пуле появляется ликвидность;
//  4. сохраняет всё в devnet-pool.json (нужно на неделях 12–13).
//
// Запуск: ANCHOR_WALLET=<keypair> npm run create-pool
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, createMint, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";
import {
  Raydium, DEVNET_PROGRAM_ID, DEV_API_URLS, TxVersion, TickUtils, PoolUtils,
} from "@raydium-io/raydium-sdk-v2";
import BN from "bn.js";
import Decimal from "decimal.js";
import fs from "fs";
import os from "os";
import path from "path";

const RPC = process.env.DEVNET_RPC ?? "https://api.devnet.solana.com";
const WALLET = process.env.ANCHOR_WALLET ?? path.join(os.homedir(), ".config/solana/id.json");
const DECIMALS = 6;
const SUPPLY = 1_000_000;
const PRICE = 1;                       // 1 TOKEN_A = 1 TOKEN_B
const RANGE = [0.9, 1.1];              // диапазон позиции
const LIQ_A = 100_000;                 // сколько TOKEN_A кладём в позицию
const TICK_SPACING = 60;               // комиссия 0.25%
const ex = (k: string, v: string) => `https://explorer.solana.com/${k}/${v}?cluster=devnet`;

async function main() {
  const owner = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(WALLET, "utf8"))));
  const conn = new Connection(RPC, "confirmed");
  console.log("Кошелёк:", owner.publicKey.toBase58(), "| баланс", (await conn.getBalance(owner.publicKey)) / 1e9, "SOL");

  // 1. Токены
  const mints = [await createMint(conn, owner, owner.publicKey, null, DECIMALS), await createMint(conn, owner, owner.publicKey, null, DECIMALS)];
  for (const m of mints) {
    const ata = await getOrCreateAssociatedTokenAccount(conn, owner, m, owner.publicKey);
    await mintTo(conn, owner, m, ata.address, owner, BigInt(SUPPLY) * 10n ** BigInt(DECIMALS));
  }
  // Raydium хранит в пуле token_0 < token_1 по адресу. Назовём TOKEN_A меньший — так цена пула = цена A в B.
  const [mintA, mintB] = mints.sort((a, b) => a.toBuffer().compare(b.toBuffer()));
  console.log("[1/3] TOKEN_A:", mintA.toBase58(), "\n      TOKEN_B:", mintB.toBase58());

  // 2. Пул
  const raydium = await Raydium.load({
    owner, connection: conn, cluster: "devnet", disableFeatureCheck: true, disableLoadToken: true,
    blockhashCommitment: "finalized", urlConfigs: DEV_API_URLS,
  });
  const configs = await raydium.api.getClmmConfigs();
  const config = configs.find((c) => c.tickSpacing === TICK_SPACING) ?? configs[0];
  const tok = (m: PublicKey) => ({ address: m.toBase58(), programId: TOKEN_PROGRAM_ID.toBase58(), decimals: DECIMALS }) as any;
  const created = await raydium.clmm.createPool({
    programId: DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID, mint1: tok(mintA), mint2: tok(mintB),
    ammConfig: { ...config, id: new PublicKey(config.id), fundOwner: "", description: "" } as any,
    initialPrice: new Decimal(PRICE), txVersion: TxVersion.V0,
  });
  const { txId: txPool } = await created.execute({ sendAndConfirm: true });
  const poolId = String((created.extInfo as any).address.id);
  console.log("[2/3] Пул:", poolId, `(fee ${config.tradeFeeRate / 10000}%, tickSpacing ${config.tickSpacing})`);

  // 3. Позиция с моего кошелька
  await new Promise((r) => setTimeout(r, 3000));
  const { poolInfo, poolKeys } = await raydium.clmm.getPoolInfoFromRpc(poolId);
  const tick = (p: number) => TickUtils.getPriceAndTick({ poolInfo, price: new Decimal(p), baseIn: true }).tick;
  const [tickLower, tickUpper] = [tick(RANGE[0]), tick(RANGE[1])];
  const amountA = new BN(LIQ_A).mul(new BN(10 ** DECIMALS));
  const est = await PoolUtils.getLiquidityAmountOutFromAmountIn({
    poolInfo, slippage: 0, inputA: true, tickLower, tickUpper, amount: amountA, add: true,
    amountHasFee: true, epochInfo: await raydium.fetchEpochInfo(),
  });
  const opened = await raydium.clmm.openPositionFromBase({
    poolInfo, poolKeys, tickLower, tickUpper, base: "MintA", ownerInfo: { useSOLBalance: true },
    baseAmount: amountA, otherAmountMax: est.amountSlippageB.amount.muln(1.02), txVersion: TxVersion.V0,
  });
  const { txId: txPos } = await opened.execute({ sendAndConfirm: true });
  const nft = (opened.extInfo as any).nftMint.toBase58();
  const after = await raydium.clmm.getPoolInfoFromRpc(poolId);
  console.log("[3/3] Позиция NFT:", nft, `тики ${tickLower}…${tickUpper}`);

  const out = {
    cluster: "devnet", clmmProgram: DEVNET_PROGRAM_ID.CLMM_PROGRAM_ID.toBase58(),
    tokenA: mintA.toBase58(), tokenB: mintB.toBase58(), poolId, ammConfig: String(config.id),
    feeRate: config.tradeFeeRate, tickSpacing: config.tickSpacing,
    priceNow: after.poolInfo.price, range: RANGE, tickLower, tickUpper,
    positionNft: nft, personalPosition: (opened.extInfo as any).personalPosition?.toBase58?.(),
    amountA: LIQ_A, txPool, txPosition: txPos,
    links: { pool: ex("address", poolId), nft: ex("address", nft), txPool: ex("tx", txPool), txPosition: ex("tx", txPos) },
  };
  fs.writeFileSync("devnet-pool.json", JSON.stringify(out, null, 2) + "\n");
  console.log(JSON.stringify(out, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });
