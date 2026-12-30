// TOP 5 BY NICHE: this is the one file to edit when choosing coins.
//
// HOW TO PUBLISH A NICHE
//   1. Put up to five coins in its "coins" list, best first.
//   2. Change  published: false  to  published: true.
//   3. Change "reviewed" at the bottom to today's date.
// Until then visitors see "Picks coming soon" for that niche. To preview your list, open
//   /top-niches?draft=1
//
// EACH COIN
//   id     the coin's CoinGecko ID (the last part of its CoinGecko web address)
//   why    one plain sentence on why it made the list
//   real   true / false / null   Do people outside the team really use it today?
//   paid   true / false / null   Does money made by the project reach the token's holders?
//   (null shows as "still checking". The other three checks fill in by themselves from live prices.)
module.exports = {
  reviewed: '2026-12-30',
  niches: [
    {
      id: 'privacy', name: 'Privacy', cat: 'privacy-coins', match: /^privacy coins/i, published: true,
      what: 'Coins and networks that keep amounts, addresses or business data from being public to everyone.',
      year: 'The strongest story of 2026. The group grew from about $7 billion to $34 billion in the year to September, led by Zcash, then gave part of it back.',
      watch: 'Check whether people use the private part. As of the third quarter, about 70% of Zcash still sat in public addresses.',
      src: [['The Context, 2026 review', 'https://thecontextbyyap.substack.com/p/crypto-2026-year-in-review'], ['CoinMarketCap Academy', 'https://coinmarketcap.com/academy/article/crypto-narratives-2026-hype-ondo-zcash']],
      coins: [
        { id: 'zcash', why: 'The largest privacy coin. Private transfers are optional.', real: null, paid: null },
        { id: 'monero', why: 'Private by default, for every transfer.', real: null, paid: null },
        { id: 'midnight-3', why: 'Private apps from the Cardano family. The NIGHT coin itself is public.', real: null, paid: null },
        { id: 'canton-network', why: 'Lets banks and funds keep deal details between the parties involved.', real: true, paid: null },
        { id: 'dash', why: 'A payments coin from 2014 with an optional privacy feature.', real: null, paid: null }
      ]
    },
    {
      id: 'rwa', name: 'Real-world assets (RWA)', cat: 'real-world-assets-rwa', match: /^real world assets/i, published: true,
      what: 'Networks and apps that put everyday investments, such as Treasury bills, loans, funds and stocks, on a blockchain.',
      year: 'The business grew while most of its coins fell. Tokenized assets reached about $41.5 billion, yet only one of the ten largest RWA coins rose.',
      watch: 'Ask how the coin itself gets paid. A busy platform does not always send money to its token.',
      src: [['BSC News, rwa.xyz figures', 'https://bsc.news/news/xrp-ledger-rwa-value-7-billion'], ['Stobox, State of RWA 2026', 'https://www.stobox.io/reports/state-of-rwa-2026'], ['Crypto.com Research, 2026 review', 'https://crypto.com/en-ae/research/2026-review-2027-ahead'], ['CoinMarketCap Academy', 'https://coinmarketcap.com/academy/article/crypto-narratives-2026-hype-ondo-zcash']],
      coins: [
        { id: 'canton-network', why: 'By far the most asset value recorded on any network rwa.xyz tracks.', real: true, paid: null },
        { id: 'ripple', why: 'About $7 billion in real-world assets on the XRP Ledger in December.', real: true, paid: null },
        { id: 'stellar', why: 'About $5 billion in tokenized assets held directly on its network.', real: true, paid: null },
        { id: 'avalanche-2', why: 'About $12.7 billion in assets recorded, mostly tracked rather than traded there.', real: true, paid: null },
        { id: 'ondo-finance', why: 'Runs tokenized Treasury and stock products. The coin gets no share of fees.', real: true, paid: false }
      ]
    },
    {
      id: 'defi', name: 'DeFi', cat: 'decentralized-finance-defi', match: /^decentralized finance/i, published: true,
      what: 'Trading, lending and borrowing run by software instead of a bank or broker.',
      year: 'Money left the sector overall, but a few leaders pulled ahead. Hyperliquid led in trading, and Morpho went from 8% to 19% of DeFi loans in a year.',
      watch: 'Look at fees and who keeps them. Hyperliquid spends most of its fees buying back its coin; Morpho passes none to its token so far.',
      src: [['Crypto.com Research, 2026 review', 'https://crypto.com/en-ae/research/2026-review-2027-ahead'], ['Castle Labs on buybacks', 'https://castlelabs.io/research/token-buybacks'], ['KuCoin News on Morpho', 'https://www.kucoin.com/news/flash/morpho-s-defi-loan-share-rises-to-19-in-one-year-aave-s-outstanding-loans-down-63-from-peak'], ['CoinMarketCap Academy', 'https://coinmarketcap.com/academy/article/crypto-narratives-2026-hype-ondo-zcash']],
      coins: [
        { id: 'hyperliquid', why: 'The leader in on-chain futures trading. Fees buy back the coin.', real: true, paid: true },
        { id: 'uniswap', why: 'Turned on its fee switch in late 2025. Part of its fees now burn UNI.', real: true, paid: true },
        { id: 'aave', why: 'Still the largest DeFi lender, though its loans shrank in 2026.', real: true, paid: true },
        { id: 'morpho', why: 'The fastest-growing big lender. It passes no fees to the coin so far.', real: true, paid: false },
        { id: 'flare-networks', why: 'Puts XRP to work in DeFi apps. The smallest of the five.', real: true, paid: null }
      ]
    },
    {
      id: 'compute', name: 'AI and compute', cat: 'artificial-intelligence', match: /^artificial intelligence/i, published: true,
      what: 'Networks that rent out computer power from many owners, and projects that run or pay AI tools.',
      year: 'Real use, small income, falling prices. Render and Akash together showed about $9.3 million a year in on-chain income in November.',
      watch: 'Separate income you can check on the blockchain from numbers a company reports about itself.',
      src: [['CoinDesk on Bittensor', 'https://www.coindesk.com/tech/2026/12/30/bittensor-founder-pledges-to-repay-users-after-reported-usd36-million-tao-hack'], ['Bankless on Venice', 'https://www.bankless.com/read/news/venice-notches-seventh-straight-record-vvv-burn-at-535k'], ['Coinpaprika on DePIN and AI', 'https://coinpaprika.com/education/depin-ai-convergence'], ['CoinMarketCap Academy', 'https://coinmarketcap.com/academy/article/crypto-narratives-2026-hype-ondo-zcash']],
      coins: [
        { id: 'venice-token', why: 'Private AI service that burns coins with part of its income. New coins still outpace burns.', real: true, paid: true },
        { id: 'near', why: 'A network built around AI agents, with quantum-safe accounts too.', real: null, paid: null },
        { id: 'bittensor', why: 'Pays people to build AI services. Halted December 30 after a theft of about $36 million.', real: null, paid: null },
        { id: 'theta-token', why: 'Rents out GPU power through EdgeCloud. Theta Fuel (TFUEL) pays for the work. A lawsuit is pending.', real: null, paid: null },
        { id: 'aethir', why: 'A GPU cloud with large self-reported income that outside trackers have not confirmed.', real: null, paid: null }
      ]
    },
    {
      id: 'quantum', name: 'Quantum-ready', cat: 'quantum-resistant', match: /^quantum/i, published: true,
      what: 'Networks preparing for the day a powerful quantum computer could break today\'s wallet signatures.',
      year: 'It took off in December after warnings about encryption. Algorand, NEAR and Sui now offer optional quantum-safe accounts; many others only have a plan.',
      watch: 'Ask whether it works today or is only a promise. Some of December\'s biggest jumps were little-traded coins with just the label.',
      src: [['Decrypt', 'https://decrypt.co/384554/from-bitcoin-to-zcash-how-crypto-projects-are-moving-to-go-quantum-safe'], ['DropsTab Research', 'https://news.dropstab.com/research/quantum-resistant-crypto'], ['CoinMarketCap on Sui', 'https://coinmarketcap.com/academy/article/sui-post-quantum-ml-dsa-65-signatures-mainnet']],
      coins: [
        { id: 'algorand', why: 'Optional quantum-safe accounts have been live since August.', real: true, paid: null },
        { id: 'sui', why: 'Optional quantum-safe signatures went live December 9.', real: true, paid: null },
        { id: 'near', why: 'Optional quantum-safe accounts have been live since July.', real: true, paid: null },
        { id: 'quantum-resistant-ledger', why: 'Built quantum-safe from the start in 2018. Very little trading.', real: null, paid: null },
        { id: 'starknet', why: 'Has a quantum-safe network planned for 2027. Not live yet.', real: null, paid: null }
      ]
    },
    {
      id: 'pow', name: 'Proof of work', cat: 'proof-of-work-pow', match: /^proof of work/i, published: true,
      what: 'Coins secured the way Bitcoin is: miners use computers and electricity to protect the network and earn new coins.',
      year: 'A hard year for the group. Bitcoin set a record low for mining income on December 5 and some miners switched off. The builders kept going: Kaspa added its Toccata upgrade in June, and DigiByte launched its DigiDollar stablecoin in July.',
      watch: 'See whether mining still pays as rewards shrink, because miners are the security. Smaller networks have less computing power guarding them.',
      src: [['Hashprice record, Million Miner', 'https://millionminer.com/news/bitcoin-mining-update-december-2026'], ['Kaspa status', 'https://kaspaexplained.com/status'], ['DigiByte on DigiDollar', 'https://digibyte.io/digidollar']],
      coins: [
        { id: 'bitcoin', why: 'The original, and by far the most secure and most valuable.', real: true, paid: null },
        { id: 'litecoin', why: 'Running since 2011. Blocks four times faster than Bitcoin, and an 84 million coin limit.', real: true, paid: null },
        { id: 'kaspa', why: 'Makes 10 blocks a second by letting blocks run side by side. Most coins are already mined.', real: null, paid: null },
        { id: 'bitcoin-cash', why: 'Split from Bitcoin in 2017 to fit more payments in each block. Same 21 million limit.', real: null, paid: null },
        { id: 'digibyte', why: 'Fast blocks and five mining methods since 2014. The smallest of the five.', real: null, paid: null }
      ]
    }
  ]
};
