import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const projectRoot = process.cwd();
const sourceDir = path.resolve(process.argv[2] || "../source-backup");
const readJson = async (name) => JSON.parse(await readFile(path.join(sourceDir, name), "utf8"));

const [sourceAssets, sourceInsurances, sourceInflows, sourceSettings] = await Promise.all([
  readJson("assets.json"),
  readJson("insurances.json"),
  readJson("funding-inflows.json"),
  readJson("settings.json"),
]);

if (!Array.isArray(sourceAssets) || sourceAssets.length === 0) {
  throw new Error("源资产数据为空，停止恢复，避免覆盖现有数据。");
}

const snapshotDate = sourceSettings.lastSnapshotDate || new Date().toISOString().slice(0, 10);
const exportedAt = new Date().toISOString();
const rates = { CNY: 1, ...(sourceSettings.customExchangeRates || {}) };
const targetRatios = {
  "美股": 0.375,
  "A+H股": 0.1875,
  "日股": 0.1875,
  "黄金": 0.08,
  "虚拟货币": 0.12,
  "现金": 0.05,
};
const categoryOrder = ["美股", "A+H股", "日股", "黄金", "虚拟货币", "现金"];
const sourceCategories = [...new Set(sourceAssets.map((asset) => asset.category))];
const categoryNames = [...categoryOrder, ...sourceCategories.filter((name) => !categoryOrder.includes(name))]
  .filter((name, index, names) => sourceCategories.includes(name) && names.indexOf(name) === index);
const categories = categoryNames.map((name, index) => ({
  id: index + 1,
  name,
  suggestedRatio: targetRatios[name]?.toString(),
  sortOrder: index,
}));
const categoryIds = Object.fromEntries(categories.map((category) => [category.name, category.id]));
const assets = sourceAssets.map((asset, index) => ({
  id: index + 1,
  categoryId: categoryIds[asset.category],
  name: asset.name,
  currency: asset.currency,
  sortOrder: index,
}));
const cnyValue = (value, currency) => Number(value || 0) * Number(rates[currency] || 1);
const assetValues = sourceAssets.map((asset, index) => ({
  id: index + 1,
  assetId: index + 1,
  snapshotId: 1,
  originalValue: Number(asset.valuation || 0).toString(),
  cnyValue: cnyValue(asset.valuation, asset.currency).toFixed(2),
  changeFromPrevious: "0",
}));
const roundedCnyValue = (value, currency) => Number(cnyValue(value, currency).toFixed(2));
const totalValue = assetValues.reduce((sum, value) => sum + Number(value.cnyValue), 0);
const totalCost = sourceAssets.reduce((sum, asset) => asset.cost === null || asset.cost === undefined ? sum : sum + roundedCnyValue(asset.cost, asset.currency), 0);
const totalProfit = sourceAssets.reduce((sum, asset) => asset.cost === null || asset.cost === undefined
  ? sum
  : sum + roundedCnyValue(asset.valuation, asset.currency) - roundedCnyValue(asset.cost, asset.currency), 0);
const unknownCostAssetCount = sourceAssets.filter((asset) => asset.cost === null || asset.cost === undefined).length;
for (const value of assetValues) {
  value.currentRatio = totalValue > 0 ? (Number(value.cnyValue) / totalValue).toFixed(6) : "0";
}
const cashFlows = sourceInflows.map((flow, index) => ({
  id: index + 1,
  flowDate: new Date(flow.date).toISOString(),
  flowType: flow.type,
  amount: Math.abs(Number(flow.amount || 0)).toString(),
  originalAmount: Math.abs(Number(flow.amount || 0)).toString(),
  currency: flow.currency || "CNY",
  cnyAmount: cnyValue(Math.abs(Number(flow.amount || 0)), flow.currency || "CNY").toFixed(2),
  description: flow.description || undefined,
  sourceAccount: flow.source || flow.reason || undefined,
  targetAccount: flow.reason && flow.source ? flow.reason : undefined,
  assetName: undefined,
}));
const exchangeRates = Object.entries(rates)
  .filter(([currency]) => currency !== "CNY")
  .map(([fromCurrency, rate], index) => ({
    id: index + 1,
    fromCurrency,
    toCurrency: "CNY",
    rate: Number(rate).toString(),
    effectiveDate: `${snapshotDate}T00:00:00.000Z`,
  }));

let existing = {};
try {
  existing = JSON.parse(await readFile(path.join(projectRoot, "data.json"), "utf8"));
} catch {
  // A new data file will be created when none exists.
}
const localData = {
  categories,
  assets,
  snapshots: [{ id: 1, snapshotDate: `${snapshotDate}T00:00:00.000Z`, label: snapshotDate.slice(5, 7) + snapshotDate.slice(8, 10) }],
  assetValues,
  cashFlows,
  exchangeRates,
  portfolioSummary: [{
    id: 1,
    snapshotId: 1,
    totalValue: totalValue.toFixed(2),
    changeFromPrevious: "0",
    changeFromTwoPrevious: "0",
  }],
  familyMembers: existing.familyMembers || [],
  insurancePolicies: existing.insurancePolicies || [],
  realEstate: existing.realEstate || [],
  majorExpenses: existing.majorExpenses || [],
  nextIds: {
    categories: categories.length + 1,
    assets: assets.length + 1,
    snapshots: 2,
    assetValues: assetValues.length + 1,
    cashFlows: cashFlows.length + 1,
    exchangeRates: exchangeRates.length + 1,
    portfolioSummary: 2,
    familyMembers: (existing.familyMembers?.length || 0) + 1,
    insurancePolicies: (existing.insurancePolicies?.length || 0) + 1,
    realEstate: (existing.realEstate?.length || 0) + 1,
    majorExpenses: (existing.majorExpenses?.length || 0) + 1,
  },
};
const backup = {
  meta: {
    name: "FamilyWealth 家庭资产管理系统",
    sourceUrl: "https://my-language-pal-33.lovable.app/",
    exportedAt,
    snapshotDate,
    assetCount: sourceAssets.length,
    fundingInflowCount: sourceInflows.length,
    insuranceCount: sourceInsurances.length,
    totalValueCny: Number(totalValue.toFixed(2)),
    totalCostCny: Number(totalCost.toFixed(2)),
    totalProfitCny: Number(totalProfit.toFixed(2)),
    unknownCostAssetCount,
    targetRatios,
  },
  assets: sourceAssets,
  fundingInflows: sourceInflows,
  insurances: sourceInsurances,
  settings: sourceSettings,
};
await mkdir(path.join(projectRoot, "client/public/data"), { recursive: true });
await writeFile(path.join(projectRoot, "data.json"), JSON.stringify(localData, null, 2) + "\n");
await writeFile(path.join(projectRoot, "client/public/data/family-wealth-backup.json"), JSON.stringify(backup, null, 2) + "\n");
console.log(JSON.stringify({
  assets: sourceAssets.length,
  fundingInflows: sourceInflows.length,
  insurances: sourceInsurances.length,
  totalValueCny: backup.meta.totalValueCny,
  totalCostCny: backup.meta.totalCostCny,
  totalProfitCny: backup.meta.totalProfitCny,
}, null, 2));
