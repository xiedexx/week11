# Неделя 11 — AMM и концентрированная ликвидность (Raydium CLMM)

Свои тестовые токены, свой CLMM-пул Raydium в devnet и позиция с моего кошелька. Программа vault на этой неделе не меняется (код недель 8–10 лежит здесь же).

## Адреса

| | |
|---|---|
| TOKEN_A | [`3RxPercd…`](https://explorer.solana.com/address/2zRd6bxVAhLMMqx8XJk5fP2qczvSPBb9QbnYefhf9eoB?cluster=devnet) |
| TOKEN_B | [`E2RwYaGt…`](https://explorer.solana.com/address/3VN4EGovZdyag9z46KcZ25DDwjqSayfHcnMmWY1KjKqo?cluster=devnet) |
| **Пул** Raydium CLMM | [`9k5sPxi1…`](https://explorer.solana.com/address/6aRCBVcLP9yu3Nvm61RFXDcWrgTvtbvmLDdtbkUfF2rZ?cluster=devnet) |
| Конфиг пула (fee 0.25%, tickSpacing 60) | [`CD4aJtX1…`](https://explorer.solana.com/address/CD4aJtX11cqTCAc83nxSPkkh5JW2yjD6uwHeovjqQ1qu?cluster=devnet) |
| **Позиция** (NFT) | [`E681YZUF…`](https://explorer.solana.com/address/AqDfkmhvGXkx6jj4hcYLKbBKgosgNUVhg4BDy6XxkjVr?cluster=devnet) |
| Personal position | [`J3ETVPdc…`](https://explorer.solana.com/address/DoBq5Uq6XyNwEh4TdDeA7WDF6W6vCx1sjRaU98w1gH7p?cluster=devnet) |
| Создание пула | [tx](https://explorer.solana.com/tx/3E1GMGKnHkMACNhR9NGwu3s3muU58UZSGApVHcgLbMT28GpbR341MoxtbbY78yaUseNV3rfSdkAD6bGiR31aiGut?cluster=devnet) |
| Открытие позиции | [tx](https://explorer.solana.com/tx/XEpMQ7MHFVQSynhb3eenxRoSjFPy8krCc7ZV5BGbKaDfwiYB71qDJ26WiTR8iQwAhwxVHyQiT29VVhw49Y7RUUb?cluster=devnet) |
| Программа Raydium CLMM (devnet) | [`DRayAUgE…`](https://explorer.solana.com/address/DRayAUgENGQBKVaX8owNhgzkEDyoHTGVEGHVJT1E9pfH?cluster=devnet) |

Все адреса также в `devnet-pool.json` — его используют скрипты недель 12–13.

## Цена и диапазон

- **Текущая цена пула: 1 TOKEN_A = 1 TOKEN_B** (стартовая цена при создании).
- **Диапазон позиции: 0.9 – 1.1** (тики −1080 … 960), то есть ±10% от цены. В позицию положено 100 000 TOKEN_A и столько же TOKEN_B.

**Почему такой диапазон.** Токены учебные, и цена может двигаться только от обменов в нашем пуле, которые мы же и делаем. Поэтому:
- уже, чем «от 0 до бесконечности»: вся ликвидность работает около текущей цены, и комиссии с каждого обмена выше;
- ±10%, а не ±1%: обмены на неделях 12–13 (сотни и тысячи токенов) не выбивают цену из диапазона, и позиция не «засыпает»;
- шире ±10% нет смысла: ликвидность размазалась бы, и даже небольшие обмены сильнее двигали бы цену.

## Как это работает

- **AMM**: пул сам держит два токена, цену задаёт формула, а не стакан заявок. Крупная сделка двигает цену сильнее (price impact).
- **CLMM**: провайдер выбирает ценовой диапазон. Пока цена внутри, его деньги участвуют в обменах и зарабатывают комиссию. Вышла цена за диапазон — позиция целиком в одном токене и ничего не зарабатывает, пока цену не вернут или диапазон не передвинут.
- Позиция в Raydium — это **NFT**: кто держит NFT, тот владеет позицией.
- Цены разбиты на **тики** (шаг 60 у этого пула). Тик *i* ↔ цена 1.0001^i.

## Запуск

```bash
npm install
solana config set --url devnet   # нужно ~0.3 SOL
ANCHOR_WALLET=~/.config/solana/id.json npm run create-pool
```

Скрипт `scripts/create-pool.ts` (Raydium SDK v2): создаёт два токена и выпускает по 1 000 000 себе → берёт из API Raydium конфиг комиссий → создаёт пул с ценой 1 → открывает позицию 0.9–1.1 → сохраняет `devnet-pool.json`.
