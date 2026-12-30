export const INVESTMENT_ACADEMY_DISCLAIMER =
  'PRATIBHA Investment Academy provides financial education only. It does not provide personalised investment recommendations or execute investments. All simulations are fictional. Real financial decisions require appropriate adult involvement and independent professional guidance.';

export interface InvestmentLesson {
  id: string;
  title: string;
  summary: string;
  keyPoints: string[];
  example?: string;
}

export interface InvestmentTypeCard {
  id: string;
  name: string;
  riskProfile: 'Lower Risk' | 'Moderate Risk' | 'Higher Risk' | 'Varies by Structure';
  howItWorks: string;
  returnDrivers: string;
  mainRisks: string;
  liquidity: string;
  timeHorizon: string;
  costsAndCharges: string;
  commonMisunderstanding: string;
}

export interface FictionalCompanyStatement {
  id: string;
  name: string;
  sector: string;
  revenueCr: number;
  expensesCr: number;
  netProfitCr: number;
  debtCr: number;
  cashCr: number;
  sharePriceInr: number;
  epsInr: number;
  peRatio: number;
  dividendYieldPct: number;
  note: string;
}

export interface FictionalAssetOption {
  id: string;
  label: string;
  category: 'Fixed Income' | 'Index Fund' | 'Large-Cap Stock' | 'Gold' | 'Cash / Emergency';
  description: string;
  scenarioReturns: Record<'steady' | 'dip' | 'growth' | 'stagflation', number>;
}

export const FUNDAMENTALS_LESSONS: InvestmentLesson[] = [
  {
    id: 'inv-f1',
    title: 'What Investing Means (vs Saving)',
    summary:
      'Saving sets aside cash safely for near-term needs; investing puts money into productive assets aiming to grow purchasing power over time—while accepting risk.',
    keyPoints: [
      'Savings belong in safe, liquid accounts for emergencies and short-term goals.',
      'Investing involves uncertainty: values can fall, especially over short periods.',
      'Both habits matter—do not invest money you urgently need next month.',
    ],
  },
  {
    id: 'inv-f2',
    title: 'Why People Invest & Inflation',
    summary:
      'Inflation gradually raises the cost of everyday goods. Cash earning less than inflation quietly loses buying power.',
    keyPoints: [
      'If inflation averages 6% per year, ₹10,000 buys less after 10 years if idle.',
      'Real return ≈ Nominal return minus inflation rate.',
      'Beating inflation historically requires taking calculated, long-term risk.',
    ],
  },
  {
    id: 'inv-f3',
    title: 'Compounding Explained',
    summary:
      'Compounding happens when previous gains stay invested and begin generating gains of their own over long horizons.',
    keyPoints: [
      'Time matters dramatically: starting small early often rivals larger contributions started late.',
      'Compounding is not guaranteed every year—real market returns fluctuate.',
      'Try the Compounding Simulator to inspect nominal vs inflation-adjusted curves.',
    ],
  },
  {
    id: 'inv-f4',
    title: 'Risk, Return, Liquidity & Time Horizon',
    summary:
      'Higher potential returns almost always come with higher risk of loss or temporary drops.',
    keyPoints: [
      'Liquidity means how quickly and fairly you can convert an asset back into cash.',
      'Short goals (0–2 years) favor liquidity and stability; long goals (7+ years) handle volatility better.',
      'Beware any pitch promising "high returns with zero risk".',
    ],
  },
  {
    id: 'inv-f5',
    title: 'Diversification & Financial Goals',
    summary:
      'Spreading exposure across unrelated asset types prevents one bad event from wiping out an entire plan.',
    keyPoints: [
      'Define goals first (education, emergency cushion, long-term goal) before learning instruments.',
      'Diversification lowers single-company shock, though broad markets can still drop together.',
      'Test concentrated vs diversified mixes inside the Fictional Portfolio Simulator.',
    ],
  },
];

export const INVESTMENT_TYPES: InvestmentTypeCard[] = [
  {
    id: 'type-fd',
    name: 'Fixed Deposits (FDs)',
    riskProfile: 'Lower Risk',
    howItWorks: 'You lock money with a bank/institution for a chosen tenure at a stated interest rate.',
    returnDrivers: 'Fixed interest paid periodically or at maturity.',
    mainRisks: 'Inflation may reduce real buying power; credit risk in weaker institutions; premature withdrawal penalties.',
    liquidity: 'Low to moderate (penalties may apply for early exit).',
    timeHorizon: 'Short to medium term (months to 5 years).',
    costsAndCharges: 'Tax on interest earned; early-exit penalty if broken early.',
    commonMisunderstanding: 'Assuming FD interest always beats inflation after tax.',
  },
  {
    id: 'type-gov',
    name: 'Government Savings Instruments',
    riskProfile: 'Lower Risk',
    howItWorks: 'Small-savings schemes or sovereign bonds backed by the government (subject to eligibility rules).',
    returnDrivers: 'Government-declared interest rates (often revised periodically).',
    mainRisks: 'Rate revisions, long lock-in rules, and inflation risk over long stretches.',
    liquidity: 'Low to moderate depending on specific scheme lock-in.',
    timeHorizon: 'Medium to long term (5–15 years depending on scheme).',
    costsAndCharges: 'Check lock-in, tax rules, and withdrawal penalties before investing.',
    commonMisunderstanding: 'Assuming money can be withdrawn freely anytime without conditions.',
  },
  {
    id: 'type-bonds',
    name: 'Bonds',
    riskProfile: 'Varies by Structure',
    howItWorks: 'A loan made by investors to a government or company in exchange for periodic interest and principal repayment.',
    returnDrivers: 'Coupon interest payments and bond price changes when market rates move.',
    mainRisks: 'Default/credit risk (issuer fails to repay) and interest-rate risk (bond prices fall when rates rise).',
    liquidity: 'Government bonds are generally more liquid than smaller corporate bonds.',
    timeHorizon: 'Medium to long term.',
    costsAndCharges: 'Brokerage, spreads, or fund expense ratio if held via a bond fund.',
    commonMisunderstanding: 'Thinking all corporate bonds are as safe as government deposits.',
  },
  {
    id: 'type-mf',
    name: 'Mutual Funds',
    riskProfile: 'Moderate Risk',
    howItWorks: 'Pools money from many investors; a fund manager invests it across a basket of stocks, bonds, or both.',
    returnDrivers: 'Change in Net Asset Value (NAV) from underlying securities + dividends/interest.',
    mainRisks: 'Market volatility, manager underperformance, sector concentration.',
    liquidity: 'High for most open-ended funds (settled within a few business days; exit loads may apply).',
    timeHorizon: '3–5+ years for debt/hybrid; 7+ years typically for equity funds.',
    costsAndCharges: 'Annual expense ratio, exit load (if sold early), applicable taxes.',
    commonMisunderstanding: 'Thinking mutual funds guarantee positive returns every year.',
  },
  {
    id: 'type-index',
    name: 'Index Funds',
    riskProfile: 'Moderate Risk',
    howItWorks: 'Passively tracks a broad market index (such as top 50 or 500 companies) rather than picking winners.',
    returnDrivers: 'Overall performance of the tracked market index minus small fees.',
    mainRisks: 'Full exposure to broad market downturns; no protection when the whole index drops.',
    liquidity: 'High (open-ended redemption in business days).',
    timeHorizon: 'Long term (7+ years).',
    costsAndCharges: 'Generally lower expense ratio than active funds, plus tracking error.',
    commonMisunderstanding: 'Assuming "passive" means "risk-free".',
  },
  {
    id: 'type-etf',
    name: 'Exchange-Traded Funds (ETFs)',
    riskProfile: 'Moderate Risk',
    howItWorks: 'Similar to index/basket funds, but units trade on a stock exchange during market hours.',
    returnDrivers: 'Underlying basket price movement + market supply/demand.',
    mainRisks: 'Market risk, tracking error, and low trading volume creating wide buy/sell spreads.',
    liquidity: 'Intraday on exchange (depends on trading volume).',
    timeHorizon: 'Long term.',
    costsAndCharges: 'Expense ratio, brokerage charges, demat fees, bid-ask spread.',
    commonMisunderstanding: 'Trading ETFs rapidly like lottery tickets instead of understanding the basket.',
  },
  {
    id: 'type-stocks',
    name: 'Stocks & Shares',
    riskProfile: 'Higher Risk',
    howItWorks: 'Represents fractional ownership in a single public company.',
    returnDrivers: 'Business earnings growth, investor expectations, and optional dividends.',
    mainRisks: 'Severe price swings, poor management, competition, or total loss if a company fails.',
    liquidity: 'High for large listed stocks; lower for small thinly-traded stocks.',
    timeHorizon: 'Long term (typically 7–10+ years if researching businesses carefully).',
    costsAndCharges: 'Brokerage, statutory transaction taxes, demat charges.',
    commonMisunderstanding: 'Thinking a low share price (e.g., ₹20) automatically means a stock is "cheap".',
  },
  {
    id: 'type-gold',
    name: 'Gold',
    riskProfile: 'Moderate Risk',
    howItWorks: 'Precious metal held physically or via regulated paper/ETF formats as a store-of-value diversifier.',
    returnDrivers: 'Global price movements, currency shifts, inflation uncertainty, and demand.',
    mainRisks: 'Does not generate dividends or profits; can experience flat or falling stretches for years.',
    liquidity: 'High for ETFs/bullion; making charges reduce physical jewelry resale value.',
    timeHorizon: 'Long term (diversification slice).',
    costsAndCharges: 'Making charges/storage (jewelry), expense ratio (gold ETFs).',
    commonMisunderstanding: 'Counting jewelry making charges as investment value.',
  },
  {
    id: 'type-realestate',
    name: 'Real Estate',
    riskProfile: 'Varies by Structure',
    howItWorks: 'Owning physical property (land, house, shop) or regulated fractional property vehicles (like REITs).',
    returnDrivers: 'Rental income and long-term property value changes.',
    mainRisks: 'High upfront cost, legal/title disputes, vacancies, repairs, and slow selling timelines.',
    liquidity: 'Very low for physical property (months to sell); higher for listed REITs.',
    timeHorizon: 'Very long term (7–15+ years).',
    costsAndCharges: 'Stamp duty, registration, maintenance, property tax, brokerage.',
    commonMisunderstanding: 'Assuming property prices only go up quickly with zero maintenance costs.',
  },
];

export const STOCK_MARKET_LESSONS: InvestmentLesson[] = [
  {
    id: 'stk-l1',
    title: 'What a Stock Represents & How Exchanges Work',
    summary:
      'A share is a tiny piece of ownership in a real company. Stock exchanges provide regulated, transparent marketplaces where buyers and sellers agree on prices.',
    keyPoints: [
      'Stock exchanges match orders openly—they do NOT set "fair" prices or guarantee profits.',
      'IPO (Initial Public Offering) is the first time a private company offers shares publicly.',
      'Market Capitalisation = Share Price × Total Shares Outstanding (company size, not just share price!).',
    ],
  },
  {
    id: 'stk-l2',
    title: 'Dividends, Bull & Bear Markets & Why Prices Move',
    summary:
      'Prices fluctuate daily based on earnings, interest rates, economic news, and human fear or optimism.',
    keyPoints: [
      'Dividends are optional portions of profit shared with owners—never guaranteed.',
      'Bull market = sustained rising sentiment; Bear market = sustained falling sentiment (often 20%+ drop).',
      'Past price performance never guarantees future results.',
    ],
  },
  {
    id: 'stk-l3',
    title: 'Reading Basic Financial Statements & P/E Ratio',
    summary:
      'Revenue shows total sales; net profit shows what stays after expenses, interest, and taxes; debt vs cash shows resilience.',
    keyPoints: [
      'P/E Ratio = Share Price ÷ Earnings Per Share (EPS). It shows how much buyers pay per ₹1 of annual profit.',
      'A very high P/E implies high expectations—any disappointment can cause steep drops.',
      'Always compare ratios within the same industry alongside debt and cash flow.',
    ],
  },
];

export const FICTIONAL_COMPANIES: FictionalCompanyStatement[] = [
  {
    id: 'fc-kaveri',
    name: 'Kaveri Solar Tech Ltd. (Fictional)',
    sector: 'Renewable Equipment',
    revenueCr: 420,
    expensesCr: 348,
    netProfitCr: 52,
    debtCr: 110,
    cashCr: 64,
    sharePriceInr: 480,
    epsInr: 20,
    peRatio: 24,
    dividendYieldPct: 0.6,
    note: 'Growing rapidly but carries higher debt to expand manufacturing capacity. Educational example only.',
  },
  {
    id: 'fc-vindhya',
    name: 'Vindhya Consumer Foods Ltd. (Fictional)',
    sector: 'Packaged Staples',
    revenueCr: 980,
    expensesCr: 840,
    netProfitCr: 105,
    debtCr: 18,
    cashCr: 195,
    sharePriceInr: 620,
    epsInr: 31,
    peRatio: 20,
    dividendYieldPct: 1.8,
    note: 'Steady sales with strong cash cushion and low debt. Slower growth than smaller tech peers. Educational example only.',
  },
  {
    id: 'fc-deccan',
    name: 'Deccan Rail Logistics Ltd. (Fictional)',
    sector: 'Freight & Logistics',
    revenueCr: 310,
    expensesCr: 286,
    netProfitCr: 14,
    debtCr: 240,
    cashCr: 22,
    sharePriceInr: 95,
    epsInr: 5,
    peRatio: 19,
    dividendYieldPct: 0.0,
    note: 'Low share price (₹95) does NOT automatically mean safe or cheap—notice thin profit and heavy debt! Educational example only.',
  },
];

export const MUTUAL_FUND_LESSONS: InvestmentLesson[] = [
  {
    id: 'mf-l1',
    title: 'Active vs Passive Investing & Index Funds',
    summary:
      'Active funds employ managers trying to beat a benchmark; passive index funds simply mirror a market index at lower ongoing cost.',
    keyPoints: [
      'Many active funds struggle to beat their benchmark consistently after fees over long horizons.',
      'Higher fees compound against you just like returns compound for you.',
      'Look at benchmark comparison over full market cycles (not just 1 lucky year).',
    ],
  },
  {
    id: 'mf-l2',
    title: 'NAV, Expense Ratio & SIP Concepts',
    summary:
      'NAV (Net Asset Value) is the per-unit value of a fund; SIP (Systematic Investment Plan) invests a fixed amount regularly to build discipline.',
    keyPoints: [
      'A ₹10 NAV is NOT "cheaper" than a ₹500 NAV—returns depend on percentage movement of underlying assets.',
      'Expense ratio is the yearly percentage fee charged for running the fund.',
      'IMPORTANT: SIP is a disciplined regular investing method—it does NOT guarantee profits or prevent losses in a falling market.',
    ],
  },
  {
    id: 'mf-l3',
    title: 'How to Read a Fund Factsheet (Educational)',
    summary:
      'Before evaluating any fund concept, inspect objective, benchmark, top holdings, expense ratio, riskometer, and exit load.',
    keyPoints: [
      'Check if top 10 holdings make up too much of the fund (concentration risk).',
      'Compare the fund\'s portfolio against its stated mandate.',
      'Verify whether the fund is Direct vs Regular (different expense ratios).',
    ],
  },
];

export const FICTIONAL_FUND_FACTSHEET = {
  fundName: 'Bharat Broad 50 Index Plan — Fictional Example',
  category: 'Passive Large-Cap Index (Educational Only)',
  navInr: 142.85,
  expenseRatioPct: 0.2,
  exitLoad: 'Nil (Fictional example)',
  benchmark: 'Sample Top-50 Index',
  topSectors: [
    { name: 'Financial Services', pct: 32 },
    { name: 'Information Tech', pct: 15 },
    { name: 'Consumer Staples', pct: 14 },
    { name: 'Energy & Power', pct: 13 },
    { name: 'Automobiles & Other', pct: 26 },
  ],
};

export const FINANCIAL_PLANNING_LESSONS: InvestmentLesson[] = [
  {
    id: 'fp-l1',
    title: 'Budgeting, Needs vs Wants & Saving Habits',
    summary:
      'A clear budget tells every rupee where to go before the month slips away.',
    keyPoints: [
      'Separate essential needs (food, fees, transit), wants (entertainment), and future savings.',
      'Track actual expenses for 30 days—surprises reveal easy improvements.',
      'Build saving consistency before ever thinking about investing.',
    ],
  },
  {
    id: 'fp-l2',
    title: 'Emergency Fund & Understanding Debt',
    summary:
      'Adults typically aim for 3–6 months of core expenses kept safely accessible for unexpected emergencies.',
    keyPoints: [
      'An emergency fund avoids selling investments at a bad time or taking expensive debt.',
      'High-interest debt (like unpaid credit card balances) grows much faster than typical investments.',
      'Avoid borrowing money to speculate in markets.',
    ],
  },
  {
    id: 'fp-l3',
    title: 'Avoiding Financial Scams (Red Flags Checklist)',
    summary:
      'Protecting money from scams matters even more than earning higher returns.',
    keyPoints: [
      'Red flag: Guaranteed double-money schemes, "risk-free 30% monthly" messages, or urgency pressure.',
      'Red flag: Telegram/WhatsApp "tip groups" or strangers asking for OTPs, UPI PINs, or screen sharing.',
      'Always verify claims with a trusted parent/guardian and official regulator portals.',
    ],
  },
];

export const FICTIONAL_PORTFOLIO_ASSETS: FictionalAssetOption[] = [
  {
    id: 'sim-fd',
    label: 'Safe Fixed Deposit (Fictional)',
    category: 'Fixed Income',
    description: 'Steady interest example; lower upside, lower volatility.',
    scenarioReturns: { steady: 6.5, dip: 6.5, growth: 6.8, stagflation: 6.2 },
  },
  {
    id: 'sim-index',
    label: 'Broad Market Index Fund (Fictional)',
    category: 'Index Fund',
    description: 'Diversified basket of 50 major companies; moves with overall economy.',
    scenarioReturns: { steady: 11.0, dip: -18.0, growth: 22.0, stagflation: -4.0 },
  },
  {
    id: 'sim-stock-kaveri',
    label: 'Kaveri Solar Tech (Fictional Stock)',
    category: 'Large-Cap Stock',
    description: 'Single-company higher-volatility renewable equipment stock.',
    scenarioReturns: { steady: 14.0, dip: -32.0, growth: 38.0, stagflation: -16.0 },
  },
  {
    id: 'sim-gold',
    label: 'Gold Diversifier (Fictional)',
    category: 'Gold',
    description: 'Often behaves differently from stocks during inflation or uncertainty.',
    scenarioReturns: { steady: 7.0, dip: 9.0, growth: 4.0, stagflation: 15.0 },
  },
  {
    id: 'sim-cash',
    label: 'Emergency Cash Reserve (Fictional)',
    category: 'Cash / Emergency',
    description: 'Instant liquidity buffer with minimal return (loses vs high inflation).',
    scenarioReturns: { steady: 3.0, dip: 3.0, growth: 3.0, stagflation: 3.0 },
  },
];

export const INVESTMENT_SIM_SCENARIOS = [
  {
    id: 'steady' as const,
    label: 'Steady Economy (1-Yr Sim)',
    description: 'Moderate growth, normal inflation, calm markets.',
  },
  {
    id: 'dip' as const,
    label: 'Market Downturn (1-Yr Sim)',
    description: 'Stocks fall sharply while deposits/cash hold steady.',
  },
  {
    id: 'growth' as const,
    label: 'High Optimism (1-Yr Sim)',
    description: 'Strong earnings boost stocks & index funds (not guaranteed!).',
  },
  {
    id: 'stagflation' as const,
    label: 'High Inflation / Slow Growth',
    description: 'Prices rise fast; gold holds better while single stocks swing down.',
  },
];
