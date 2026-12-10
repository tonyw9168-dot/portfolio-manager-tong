import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

let tempDir: string;
let dataFile: string;
let previousDatabaseUrl: string | undefined;
let db: typeof import("./db");

beforeAll(async () => {
  tempDir = mkdtempSync(join(tmpdir(), "family-fund-records-"));
  dataFile = join(tempDir, "data.json");
  previousDatabaseUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  process.env.DATA_FILE = dataFile;
  vi.resetModules();
  db = await import("./db");
});

afterAll(() => {
  if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = previousDatabaseUrl;
  delete process.env.DATA_FILE;
  rmSync(tempDir, { recursive: true, force: true });
});

describe("family records online CRUD", () => {
  it("persists real estate create, update and delete operations", async () => {
    const id = await db.addRealEstate({
      name: "测试自住房",
      propertyType: "住宅",
      currentValue: "5000000",
      currency: "CNY",
      loanBalance: "2000000",
      monthlyPayment: "12000",
    });

    await db.updateRealEstate(id, { currentValue: "5200000", address: "测试地址" });
    const updated = (await db.getAllRealEstate()).find(item => item.id === id);
    expect(updated?.currentValue).toBe("5200000");
    expect(updated?.address).toBe("测试地址");
    expect(JSON.parse(readFileSync(dataFile, "utf8")).realEstate).toHaveLength(1);

    await db.deleteRealEstate(id);
    expect(await db.getAllRealEstate()).toHaveLength(0);
  });

  it("persists major expense create, update and delete operations", async () => {
    const id = await db.addMajorExpense({
      expenseDate: new Date("2026-12-10"),
      title: "测试房屋月供",
      category: "住房",
      amount: "12000",
      currency: "CNY",
      isRecurring: true,
    });

    await db.updateMajorExpense(id, { amount: "12500", familyMember: "测试成员" });
    const updated = (await db.getAllMajorExpenses()).find(item => item.id === id);
    expect(updated?.amount).toBe("12500");
    expect(updated?.familyMember).toBe("测试成员");
    expect(JSON.parse(readFileSync(dataFile, "utf8")).majorExpenses).toHaveLength(1);

    await db.deleteMajorExpense(id);
    expect(await db.getAllMajorExpenses()).toHaveLength(0);
  });

  it("supports editing cash flow records", async () => {
    await db.addCashFlow({
      flowDate: new Date("2026-12-10"),
      flowType: "outflow",
      originalAmount: "100",
      currency: "CNY",
      cnyAmount: "100",
      description: "修改前",
    });
    const created = (await db.getAllCashFlows())[0];
    await db.updateCashFlow(created.id, { cnyAmount: "200", originalAmount: "200", description: "修改后" });
    const updated = (await db.getAllCashFlows())[0];
    expect(updated.cnyAmount).toBe("200");
    expect(updated.description).toBe("修改后");
    await db.deleteCashFlow(created.id);
    expect(await db.getAllCashFlows()).toHaveLength(0);
  });
});
