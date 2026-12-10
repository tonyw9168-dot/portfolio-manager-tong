import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();
const backup = JSON.parse(readFileSync(path.join(projectRoot, "client/public/data/family-wealth-backup.json"), "utf8"));
const local = JSON.parse(readFileSync(path.join(projectRoot, "data.json"), "utf8"));
const rates = { CNY: 1, ...backup.settings.customExchangeRates };

describe("FamilyWealth 独立备份", () => {
  it("保留主站记录数量、原始字段和准确汇总", () => {
    expect(backup.assets).toHaveLength(24);
    expect(backup.fundingInflows).toHaveLength(6);
    expect(backup.insurances).toHaveLength(0);
    const value = backup.assets.reduce((sum: number, asset: any) => sum + Number(asset.valuation || 0) * rates[asset.currency], 0);
    const cost = backup.assets.reduce((sum: number, asset: any) => sum + Number(asset.cost || 0) * rates[asset.currency], 0);
    expect(backup.meta.totalValueCny).toBeCloseTo(value, 2);
    expect(backup.meta.totalCostCny).toBeCloseTo(cost, 2);
    expect(backup.meta.totalProfitCny).toBeCloseTo(value - cost, 2);
    expect(backup.assets.find((asset: any) => asset.name === "谷歌")).toMatchObject({ quantity: 38, current_price: 354.06, currency: "USD" });
  });

  it("转换后的本地数据与静态备份金额一致", () => {
    expect(local.assets).toHaveLength(backup.assets.length);
    expect(local.assetValues).toHaveLength(backup.assets.length);
    expect(local.cashFlows).toHaveLength(backup.fundingInflows.length);
    const localTotal = local.assetValues.reduce((sum: number, value: any) => sum + Number(value.cnyValue), 0);
    expect(localTotal).toBeCloseTo(backup.meta.totalValueCny, 2);
    expect(Number(local.portfolioSummary[0].totalValue)).toBeCloseTo(backup.meta.totalValueCny, 2);
    expect(local.exchangeRates.find((rate: any) => rate.fromCurrency === "USD").rate).toBe("6.7");
    for (const value of local.assetValues) {
      expect(local.assets.some((asset: any) => asset.id === value.assetId)).toBe(true);
    }
  });

  it("发布的数据不包含登录凭据", () => {
    const serialized = JSON.stringify(backup);
    for (const key of ["access_token", "refresh_token", "authorization", "apikey", "password"]) {
      expect(serialized).not.toContain(key);
    }
  });
});
