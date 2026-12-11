import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();
const backup = JSON.parse(readFileSync(path.join(projectRoot, "client/public/data/family-wealth-backup.json"), "utf8"));
const local = JSON.parse(readFileSync(path.join(projectRoot, "data.json"), "utf8"));
const rates = { CNY: 1, ...backup.settings.customExchangeRates };

describe("FamilyWealth 独立备份", () => {
  it("保留主站记录数量、原始字段和准确汇总", () => {
    expect(backup.assets).toHaveLength(30);
    expect(backup.fundingInflows).toHaveLength(6);
    expect(backup.insurances).toHaveLength(0);
    const cnyValue = (asset: any, field: string) => Number((Number(asset[field] || 0) * rates[asset.currency]).toFixed(2));
    const value = backup.assets.reduce((sum: number, asset: any) => sum + cnyValue(asset, "valuation"), 0);
    const knownCostAssets = backup.assets.filter((asset: any) => asset.cost !== null && asset.cost !== undefined);
    const cost = knownCostAssets.reduce((sum: number, asset: any) => sum + cnyValue(asset, "cost"), 0);
    const profit = knownCostAssets.reduce((sum: number, asset: any) => sum + cnyValue(asset, "valuation") - cnyValue(asset, "cost"), 0);
    expect(backup.meta.totalValueCny).toBeCloseTo(value, 2);
    expect(backup.meta.totalCostCny).toBeCloseTo(cost, 2);
    expect(backup.meta.totalProfitCny).toBeCloseTo(profit, 2);
    expect(backup.meta.unknownCostAssetCount).toBe(2);
    expect(backup.assets.find((asset: any) => asset.name === "谷歌")).toMatchObject({ quantity: 40, current_price: 282.54, currency: "USD" });
  });

  it("转换后的本地数据与静态备份金额一致", () => {
    expect(local.assets).toHaveLength(backup.assets.length);
    expect(local.assetValues).toHaveLength(backup.assets.length);
    expect(local.cashFlows).toHaveLength(backup.fundingInflows.length);
    const localTotal = local.assetValues.reduce((sum: number, value: any) => sum + Number(value.cnyValue), 0);
    expect(localTotal).toBeCloseTo(backup.meta.totalValueCny, 2);
    expect(Number(local.portfolioSummary[0].totalValue)).toBeCloseTo(backup.meta.totalValueCny, 2);
    expect(local.exchangeRates.find((rate: any) => rate.fromCurrency === "USD").rate).toBe("6.6728");
    for (const value of local.assetValues) {
      expect(local.assets.some((asset: any) => asset.id === value.assetId)).toBe(true);
    }
  });

  it("银行余额按截图更新，并保留独立的民生香港美元账户", () => {
    const postal = backup.assets.find((asset: any) => asset.name === "邮政银行现金账户");
    expect(postal).toMatchObject({ valuation: 44989.48, cost: 44989.48, currency: "CNY", quoteDate: "2026-12-06" });
    const cmbcCny = backup.assets.find((asset: any) => asset.name === "民生银行人民币账户");
    expect(cmbcCny).toMatchObject({ valuation: 0, cost: 0, currency: "CNY", quoteDate: "2026-05-31" });
    const cmbcHongKong = backup.assets.find((asset: any) => asset.name === "民生香港");
    expect(cmbcHongKong).toMatchObject({ valuation: 8460, currency: "USD" });
    expect(backup.meta.totalValueCny).toBe(956033.8);
    expect(backup.meta.totalProfitCny).toBe(-107025.76);
  });

  it("缺成本港股不贡献收益，负成本基金保留券商口径", () => {
    for (const name of ["南方恒生科技", "京东集团-SW"]) {
      const asset = backup.assets.find((item: any) => item.name === name);
      expect(asset.cost).toBeNull();
      expect(asset.valuation).toBeGreaterThan(0);
    }
    const stableFund = backup.assets.find((asset: any) => asset.name === "华夏精选稳定收益基金（USD）");
    expect(stableFund.cost).toBeLessThan(0);
    expect(stableFund.notes).toContain("不显示收益率");
  });

  it("发布的数据不包含登录凭据", () => {
    const serialized = JSON.stringify(backup);
    for (const key of ["access_token", "refresh_token", "authorization", "apikey", "password"]) {
      expect(serialized).not.toContain(key);
    }
  });
});
