import { useEffect, useMemo, useState } from "react";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Database,
  Download,
  ExternalLink,
  FileJson,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

interface SourceAsset {
  id: string;
  name: string;
  category: string;
  type: string;
  currency: string;
  valuation: number | null;
  cost: number | null;
  quantity: number | null;
  current_price: number | null;
  status: string;
  updated_at?: string;
}

interface FundingInflow {
  id: string;
  amount: number;
  currency: string;
  date: string;
  description?: string;
  reason?: string;
  source?: string;
  type: "inflow" | "outflow";
}

interface BackupData {
  meta: {
    name: string;
    sourceUrl: string;
    exportedAt: string;
    snapshotDate: string;
    assetCount: number;
    fundingInflowCount: number;
    insuranceCount: number;
    targetRatios: Record<string, number>;
  };
  assets: SourceAsset[];
  fundingInflows: FundingInflow[];
  insurances: Array<Record<string, unknown>>;
  settings: {
    customExchangeRates: Record<string, number>;
    lastSnapshotDate?: string;
  };
}

type Tab = "overview" | "assets" | "flows" | "data";

const COLORS = ["#2563eb", "#f59e0b", "#10b981", "#8b5cf6", "#ef4444", "#64748b"];
const tabs: Array<{ id: Tab; label: string }> = [
  { id: "overview", label: "资产总览" },
  { id: "assets", label: "资产明细" },
  { id: "flows", label: "资金流向" },
  { id: "data", label: "原始备份" },
];

function formatCny(value: number): string {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    minimumFractionDigits: 2,
  }).format(value);
}

function formatOriginal(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("zh-CN", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export default function FamilyWealthBackup() {
  const [data, setData] = useState<BackupData | null>(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");

  useEffect(() => {
    fetch("/data/family-wealth-backup.json")
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(setData)
      .catch(() => setError("备份数据读取失败，请重新部署或恢复数据文件。"));
  }, []);

  const rates = useMemo(() => ({
    CNY: 1,
    ...(data?.settings.customExchangeRates || {}),
  }), [data]);

  const assets = useMemo(() => (data?.assets || []).map((asset) => {
    const rate = Number(rates[asset.currency] || 1);
    const value = Number(asset.valuation || 0) * rate;
    const cost = Number(asset.cost || 0) * rate;
    const profit = value - cost;
    return {
      ...asset,
      value,
      cost,
      profit,
      roi: cost !== 0 ? (profit / cost) * 100 : 0,
    };
  }), [data, rates]);

  const totals = useMemo(() => assets.reduce((result, asset) => ({
    value: result.value + asset.value,
    cost: result.cost + asset.cost,
    profit: result.profit + asset.profit,
  }), { value: 0, cost: 0, profit: 0 }), [assets]);

  const categoryTotals = useMemo(() => {
    const grouped = new Map<string, { name: string; value: number; cost: number; count: number }>();
    for (const asset of assets) {
      const current = grouped.get(asset.category) || { name: asset.category, value: 0, cost: 0, count: 0 };
      current.value += asset.value;
      current.cost += asset.cost;
      current.count += 1;
      grouped.set(asset.category, current);
    }
    return [...grouped.values()].sort((a, b) => b.value - a.value);
  }, [assets]);

  const filteredAssets = useMemo(() => assets.filter((asset) => {
    const matchesSearch = !search || `${asset.name} ${asset.category}`.toLowerCase().includes(search.toLowerCase());
    return matchesSearch && (category === "all" || asset.category === category);
  }), [assets, search, category]);

  const gainers = useMemo(() => [...assets]
    .filter((asset) => asset.profit > 0)
    .sort((a, b) => b.profit - a.profit)
    .slice(0, 5), [assets]);
  const losers = useMemo(() => [...assets]
    .filter((asset) => asset.profit < 0)
    .sort((a, b) => a.profit - b.profit)
    .slice(0, 5), [assets]);

  const flowTotals = useMemo(() => (data?.fundingInflows || []).reduce((result, flow) => {
    const amount = Number(flow.amount || 0) * Number(rates[flow.currency] || 1);
    if (flow.type === "inflow") result.inflow += amount;
    else result.outflow += amount;
    return result;
  }, { inflow: 0, outflow: 0 }), [data, rates]);

  if (error) {
    return <Layout><div className="rounded-lg border border-destructive/30 bg-destructive/10 p-6">{error}</div></Layout>;
  }
  if (!data) {
    return <Layout><div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" /></div></Layout>;
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold">FamilyWealth 资产备份</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" /> 独立静态备份
              </span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              数据快照：{data.meta.snapshotDate}。此页不依赖主站或云端数据库，主站打不开时仍可查看。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <a href={data.meta.sourceUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="mr-2 h-4 w-4" /> 打开主站
              </a>
            </Button>
            <Button asChild>
              <a href="/data/family-wealth-backup.json" download={`family-wealth-${data.meta.snapshotDate}.json`}>
                <Download className="mr-2 h-4 w-4" /> 下载完整备份
              </a>
            </Button>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto rounded-lg bg-muted p-1" role="tablist" aria-label="备份数据视图">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              data-testid={`backup-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`min-w-max flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === tab.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><Wallet className="h-4 w-4" /> 净资产</CardTitle></CardHeader>
                <CardContent><div className="text-2xl font-bold">{formatCny(totals.value)}</div><p className="mt-1 text-xs text-muted-foreground">按主站保存的汇率折算</p></CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">投入本金</CardTitle></CardHeader>
                <CardContent><div className="text-2xl font-bold">{formatCny(totals.cost)}</div><p className="mt-1 text-xs text-muted-foreground">累计成本基准</p></CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">投资收益</CardTitle></CardHeader>
                <CardContent>
                  <div className={`text-2xl font-bold ${totals.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{totals.profit >= 0 ? "+" : ""}{formatCny(totals.profit)}</div>
                  <p className={`mt-1 text-xs ${totals.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{totals.cost ? `${totals.profit >= 0 ? "+" : ""}${((totals.profit / totals.cost) * 100).toFixed(2)}%` : "暂无成本"}</p>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <Card className="min-w-0">
                <CardHeader><CardTitle>资产配置</CardTitle></CardHeader>
                <CardContent className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={categoryTotals} dataKey="value" nameKey="name" innerRadius={65} outerRadius={100} paddingAngle={2} isAnimationActive={false}>
                        {categoryTotals.map((item, index) => <Cell key={item.name} fill={COLORS[index % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(value) => formatCny(Number(value))} />
                      <Legend content={({ payload }) => (
                        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 px-2 text-xs">
                          {payload?.map((entry) => (
                            <div key={entry.value} className="flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
                              <span>{entry.value}</span>
                            </div>
                          ))}
                        </div>
                      )} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
              <Card className="min-w-0">
                <CardHeader><CardTitle>当前配置与主站目标</CardTitle></CardHeader>
                <CardContent className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">资产大类</th><th className="py-2 text-right">当前</th><th className="py-2 text-right">目标</th><th className="py-2 text-right">偏差</th></tr></thead>
                    <tbody>
                      {categoryTotals.map((item) => {
                        const currentRatio = totals.value ? (item.value / totals.value) * 100 : 0;
                        const target = Number(data.meta.targetRatios[item.name] || 0) * 100;
                        const difference = currentRatio - target;
                        return <tr key={item.name} className="border-b last:border-0"><td className="py-3 font-medium">{item.name}<span className="ml-2 text-xs text-muted-foreground">{item.count} 项</span></td><td className="py-3 text-right">{currentRatio.toFixed(1)}%</td><td className="py-3 text-right">{target.toFixed(2).replace(/\.00$/, "")}%</td><td className={`py-3 text-right ${difference >= 0 ? "text-amber-600" : "text-blue-600"}`}>{difference >= 0 ? "+" : ""}{difference.toFixed(1)}%</td></tr>;
                      })}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              {[{ title: "涨幅榜", icon: TrendingUp, items: gainers }, { title: "跌幅榜", icon: TrendingDown, items: losers }].map((list) => (
                <Card key={list.title}>
                  <CardHeader><CardTitle className="flex items-center gap-2"><list.icon className="h-5 w-5" /> {list.title}</CardTitle></CardHeader>
                  <CardContent className="space-y-4">
                    {list.items.map((asset, index) => (
                      <div key={asset.id} className="flex items-center justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-3"><span className="w-5 text-sm text-muted-foreground">{index + 1}</span><div className="min-w-0"><div className="truncate text-sm font-medium">{asset.name}</div><div className="text-xs text-muted-foreground">{asset.category}</div></div></div>
                        <div className="text-right"><div className={`text-sm font-semibold ${asset.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{asset.profit >= 0 ? "+" : ""}{formatCny(asset.profit)}</div><div className={`text-xs ${asset.roi >= 0 ? "text-emerald-600" : "text-red-600"}`}>{asset.roi >= 0 ? "+" : ""}{asset.roi.toFixed(2)}%</div></div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {activeTab === "assets" && (
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <CardTitle>资产明细（{filteredAssets.length} / {assets.length}）</CardTitle>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索资产" className="pl-9 sm:w-56" /></div>
                  <select aria-label="按资产分类筛选" value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="all">全部分类</option>{categoryTotals.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-sm">
                <thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-3">资产</th><th className="px-3 py-3">分类</th><th className="px-3 py-3">状态</th><th className="px-3 py-3 text-right">数量</th><th className="px-3 py-3 text-right">现价</th><th className="px-3 py-3 text-right">当前估值</th><th className="px-3 py-3 text-right">投入本金</th><th className="px-3 py-3 text-right">收益</th></tr></thead>
                <tbody>
                  {filteredAssets.map((asset) => (
                    <tr key={asset.id} className="border-b last:border-0 hover:bg-muted/40">
                      <td className="max-w-[240px] px-3 py-3 font-medium"><div className="truncate" title={asset.name}>{asset.name}</div><div className="text-xs text-muted-foreground">{asset.type}</div></td>
                      <td className="px-3 py-3">{asset.category}</td>
                      <td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-xs ${asset.status === "holding" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{asset.status === "holding" ? "持有中" : "已清仓"}</span></td>
                      <td className="px-3 py-3 text-right">{Number(asset.quantity || 0).toLocaleString("zh-CN", { maximumFractionDigits: 6 })}</td>
                      <td className="px-3 py-3 text-right">{formatOriginal(Number(asset.current_price || 0), asset.currency)}</td>
                      <td className="px-3 py-3 text-right"><div>{formatOriginal(Number(asset.valuation || 0), asset.currency)}</div>{asset.currency !== "CNY" && <div className="text-xs text-muted-foreground">{formatCny(asset.value)}</div>}</td>
                      <td className="px-3 py-3 text-right">{formatCny(asset.cost)}</td>
                      <td className={`px-3 py-3 text-right font-medium ${asset.profit >= 0 ? "text-emerald-600" : "text-red-600"}`}><div>{asset.profit >= 0 ? "+" : ""}{formatCny(asset.profit)}</div><div className="text-xs">{asset.roi >= 0 ? "+" : ""}{asset.roi.toFixed(2)}%</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredAssets.length === 0 && <div className="py-12 text-center text-muted-foreground">没有符合条件的资产</div>}
            </CardContent>
          </Card>
        )}

        {activeTab === "flows" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-muted-foreground"><ArrowUpRight className="h-4 w-4 text-emerald-600" /> 总流入</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-emerald-600">{formatCny(flowTotals.inflow)}</CardContent></Card>
              <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-muted-foreground"><ArrowDownLeft className="h-4 w-4 text-red-600" /> 总流出</CardTitle></CardHeader><CardContent className="text-2xl font-bold text-red-600">{formatCny(flowTotals.outflow)}</CardContent></Card>
            </div>
            <Card>
              <CardHeader><CardTitle>资金流向记录（{data.fundingInflows.length}）</CardTitle></CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-sm">
                  <thead><tr className="border-b text-left text-muted-foreground"><th className="px-3 py-3">日期</th><th className="px-3 py-3">类型</th><th className="px-3 py-3">来源／原因</th><th className="px-3 py-3">说明</th><th className="px-3 py-3 text-right">金额</th></tr></thead>
                  <tbody>{data.fundingInflows.map((flow) => <tr key={flow.id} className="border-b last:border-0"><td className="px-3 py-3">{formatDate(flow.date)}</td><td className={`px-3 py-3 font-medium ${flow.type === "inflow" ? "text-emerald-600" : "text-red-600"}`}>{flow.type === "inflow" ? "流入" : "流出"}</td><td className="px-3 py-3">{flow.source || flow.reason || "—"}</td><td className="max-w-[360px] px-3 py-3">{flow.description || "—"}</td><td className={`px-3 py-3 text-right font-medium ${flow.type === "inflow" ? "text-emerald-600" : "text-red-600"}`}>{flow.type === "inflow" ? "+" : "−"}{formatOriginal(Number(flow.amount || 0), flow.currency)}</td></tr>)}</tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "data" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Database className="h-5 w-5" /> 备份内容</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">资产记录</span><strong>{data.meta.assetCount} 条</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">资金流向</span><strong>{data.meta.fundingInflowCount} 条</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">保险记录</span><strong>{data.meta.insuranceCount} 条</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">美元汇率</span><strong>1 USD = ¥{rates.USD}</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">港币汇率</span><strong>1 HKD = ¥{rates.HKD}</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">日元汇率</span><strong>1 JPY = ¥{rates.JPY}</strong></div>
                <div className="border-t pt-3 text-muted-foreground">导出时间：{new Date(data.meta.exportedAt).toLocaleString("zh-CN")}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><FileJson className="h-5 w-5" /> 原始 JSON 文件</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm leading-6 text-muted-foreground">文件保留主站返回的完整字段，包括资产历史、账户现金流水、数量和成本。文件不包含登录令牌、密码或会话信息。</p>
                <Button asChild className="w-full"><a href="/data/family-wealth-backup.json" download={`family-wealth-${data.meta.snapshotDate}.json`}><Download className="mr-2 h-4 w-4" /> 下载完整原始备份</a></Button>
                <p className="text-xs leading-5 text-muted-foreground">这是一份静态快照，后续不会自动与主站同步。需要更新时，应重新从主站导出并部署。</p>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </Layout>
  );
}
