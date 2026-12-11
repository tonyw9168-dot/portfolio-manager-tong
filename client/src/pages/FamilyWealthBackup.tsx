import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleDollarSign,
  Database,
  Download,
  ExternalLink,
  FileJson,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { cn } from "@/lib/utils";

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
  symbol?: string;
  quoteDate?: string;
  quoteTime?: string;
  quoteSource?: string;
  priceKind?: string;
  notes?: string;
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
    unknownCostAssetCount?: number;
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
type StatVariant = "default" | "wealth" | "profit" | "loss";

const CATEGORY_COLORS: Record<string, string> = {
  美股: "#3b82f6",
  "A+H股": "#ef4444",
  日股: "#f97316",
  黄金: "#eab308",
  虚拟货币: "#8b5cf6",
  现金: "#22c55e",
  其他: "#6b7280",
};

const pageInfo: Record<Tab, { title: string; subtitle: string }> = {
  overview: { title: "仪表板", subtitle: "家庭资产总览" },
  assets: { title: "资产管理", subtitle: "查看您的所有资产" },
  flows: { title: "资金流向", subtitle: "追踪外部资金来源与支出" },
  data: { title: "数据备份", subtitle: "保存完整的家庭资产快照" },
};

function formatCny(value: number): string {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatOriginal(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("zh-CN", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

function formatCompact(value: number, showPlus = false): string {
  const sign = value < 0 ? "-" : showPlus && value > 0 ? "+" : "";
  const absolute = Math.abs(value);
  if (absolute >= 100000000) return `${sign}¥${(absolute / 100000000).toFixed(2)}亿`;
  if (absolute >= 10000) return `${sign}¥${(absolute / 10000).toFixed(2)}万`;
  return `${sign}${formatCny(absolute)}`;
}

function formatPercent(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  variant,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: typeof Wallet;
  variant: StatVariant;
}) {
  const valueColors: Record<StatVariant, string> = {
    default: "text-foreground",
    wealth: "text-accent",
    profit: "text-success",
    loss: "text-destructive",
  };
  const iconColors: Record<StatVariant, string> = {
    default: "bg-primary/10 text-primary",
    wealth: "bg-accent/10 text-accent",
    profit: "bg-success/10 text-success",
    loss: "bg-destructive/10 text-destructive",
  };
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className={cn("break-words text-2xl font-bold", valueColors[variant])}>{value}</p>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
          <div className={cn("shrink-0 rounded-lg p-3", iconColors[variant])}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function FamilyWealthBackup() {
  const [location] = useLocation();
  const [data, setData] = useState<BackupData | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const activeTab: Tab = location === "/assets"
    ? "assets"
    : location === "/funding"
      ? "flows"
      : location === "/import"
        ? "data"
        : "overview";

  useEffect(() => {
    fetch("/data/family-wealth-backup.json")
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(setData)
      .catch(() => setError("备份数据读取失败，请重新部署或恢复数据文件。"));
  }, []);

  const rates = useMemo<Record<string, number>>(() => ({
    CNY: 1,
    ...(data?.settings.customExchangeRates || {}),
  }), [data]);

  const assets = useMemo(() => (data?.assets || []).map((asset) => {
    const rate = Number(rates[asset.currency] || 1);
    const value = Number((Number(asset.valuation || 0) * rate).toFixed(2));
    const hasCost = asset.cost !== null && asset.cost !== undefined;
    const cost = hasCost ? Number((Number(asset.cost) * rate).toFixed(2)) : null;
    const profit = cost === null ? null : Number((value - cost).toFixed(2));
    const roi = cost !== null && cost > 0 && profit !== null ? (profit / cost) * 100 : null;
    return { ...asset, value, cost, profit, roi };
  }), [data, rates]);

  const totals = useMemo(() => assets.reduce((result, asset) => ({
    value: result.value + asset.value,
    cost: result.cost + (asset.cost ?? 0),
    profit: result.profit + (asset.profit ?? 0),
    unknownCost: result.unknownCost + (asset.cost === null ? 1 : 0),
  }), { value: 0, cost: 0, profit: 0, unknownCost: 0 }), [assets]);

  const categoryTotals = useMemo(() => {
    const grouped = new Map<string, { name: string; value: number; cost: number; count: number }>();
    for (const asset of assets) {
      const current = grouped.get(asset.category) || { name: asset.category, value: 0, cost: 0, count: 0 };
      current.value += asset.value;
      current.cost += asset.cost ?? 0;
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
    .filter((asset) => asset.category !== "现金" && asset.status !== "cleared" && (asset.profit ?? 0) > 0)
    .sort((a, b) => (b.profit ?? 0) - (a.profit ?? 0))
    .slice(0, 5), [assets]);
  const losers = useMemo(() => [...assets]
    .filter((asset) => asset.category !== "现金" && asset.status !== "cleared" && (asset.profit ?? 0) < 0)
    .sort((a, b) => (a.profit ?? 0) - (b.profit ?? 0))
    .slice(0, 5), [assets]);

  const flowTotals = useMemo(() => (data?.fundingInflows || []).reduce((result, flow) => {
    const amount = Number(flow.amount || 0) * Number(rates[flow.currency] || 1);
    if (flow.type === "inflow") result.inflow += amount;
    else result.outflow += amount;
    return result;
  }, { inflow: 0, outflow: 0 }), [data, rates]);

  if (error) {
    return <Layout><div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-destructive">{error}</div></Layout>;
  }
  if (!data) {
    return <Layout><div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-accent" /></div></Layout>;
  }

  const info = pageInfo[activeTab];
  const profitRate = totals.cost ? (totals.profit / totals.cost) * 100 : 0;
  const lossRatio = totals.value > 0 ? Math.min(100, Math.abs(Math.min(0, totals.profit) / totals.value) * 100) : 0;
  const downloadName = `family-wealth-${data.meta.snapshotDate}.json`;

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{info.title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {info.subtitle}
              {activeTab === "overview" && ` · 快照 ${data.meta.snapshotDate}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <a href={data.meta.sourceUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" />
                打开主站
              </a>
            </Button>
            <Button asChild>
              <a href="/data/family-wealth-backup.json" download={downloadName}>
                <Download className="h-4 w-4" />
                下载备份
              </a>
            </Button>
          </div>
        </div>

        {activeTab === "overview" && (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <StatCard title="净资产" value={formatCompact(totals.value)} icon={Wallet} variant="wealth" subtitle="当前总市值" />
              <StatCard title="投入本金" value={formatCompact(totals.cost)} icon={CircleDollarSign} variant="default" subtitle="已知成本基准" />
              <StatCard
                title="投资收益"
                value={`${formatCompact(totals.profit, true)} (${formatPercent(profitRate)})`}
                icon={totals.profit >= 0 ? TrendingUp : TrendingDown}
                variant={totals.profit >= 0 ? "profit" : "loss"}
                subtitle={totals.profit >= 0 ? "市场为你赚取" : "市场亏损"}
              />
            </div>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-lg">资本构成</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex h-8 overflow-hidden rounded-lg bg-secondary">
                  <div className="bg-muted-foreground/30" style={{ width: `${100 - lossRatio}%` }} />
                  {lossRatio > 0 && <div className="bg-destructive" style={{ width: `${lossRatio}%` }} />}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-muted-foreground/30" />
                    <span className="text-muted-foreground">本金</span>
                    <span className="font-medium">{formatCompact(totals.cost)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={cn("h-3 w-3 rounded", totals.profit >= 0 ? "bg-success" : "bg-destructive")} />
                    <span className="text-muted-foreground">{totals.profit >= 0 ? "盈利" : "亏损"}</span>
                    <span className={cn("font-medium", totals.profit >= 0 ? "text-success" : "text-destructive")}>{formatCompact(totals.profit, true)}</span>
                  </div>
                </div>
                <div className="text-center text-xs text-muted-foreground">
                  当前市值为已知本金的 {totals.cost ? ((totals.value / totals.cost) * 100).toFixed(1) : "0.0"}%
                  <span className="block pt-1">{totals.unknownCost} 项缺成本港股计入净资产，暂未计入收益</span>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="min-w-0">
                <CardHeader><CardTitle className="text-lg">资产配置</CardTitle></CardHeader>
                <CardContent>
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={categoryTotals} dataKey="value" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={2} isAnimationActive={false}>
                          {categoryTotals.map((item) => <Cell key={item.name} fill={CATEGORY_COLORS[item.name] || CATEGORY_COLORS.其他} strokeWidth={0} />)}
                        </Pie>
                        <Tooltip
                          formatter={(value) => formatCny(Number(value))}
                          contentStyle={{ backgroundColor: "#ffffff", border: "1px solid #e5e7eb", borderRadius: "8px", color: "#333333" }}
                        />
                        <Legend
                          verticalAlign="bottom"
                          formatter={(value) => <span className="text-sm text-foreground">{value}</span>}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3"><CardTitle className="text-lg">资产分布</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {categoryTotals.map((item) => {
                    const ratio = totals.value ? (item.value / totals.value) * 100 : 0;
                    const profit = item.value - item.cost;
                    const roi = item.cost > 0 ? (profit / item.cost) * 100 : 0;
                    return (
                      <div key={item.name} className="space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: CATEGORY_COLORS[item.name] || CATEGORY_COLORS.其他 }} />
                            <span className="text-sm font-medium">{item.name}</span>
                            <span className="text-xs text-muted-foreground">({item.count})</span>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-medium">{formatCompact(item.value)}</div>
                            <div className={cn("text-xs", profit >= 0 ? "text-success" : "text-destructive")}>{formatPercent(roi)}</div>
                          </div>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-secondary">
                          <div className="h-full rounded-full" style={{ width: `${ratio}%`, backgroundColor: CATEGORY_COLORS[item.name] || CATEGORY_COLORS.其他 }} />
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {[{ title: "涨幅榜", items: gainers, positive: true }, { title: "跌幅榜", items: losers, positive: false }].map((list) => (
                <Card key={list.title} className="min-w-0">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      {list.positive ? <TrendingUp className="h-5 w-5 text-success" /> : <TrendingDown className="h-5 w-5 text-destructive" />}
                      {list.title}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {list.items.map((asset, index) => (
                        <div key={asset.id} className="flex items-center justify-between gap-3 rounded-lg bg-secondary/30 p-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="w-6 shrink-0 text-lg font-bold text-muted-foreground">{index + 1}</span>
                            <div className="min-w-0">
                              <p className="truncate font-medium" title={asset.name}>{asset.name}</p>
                              <p className="text-xs text-muted-foreground">{asset.category}</p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className={cn("text-sm font-bold", (asset.profit ?? 0) >= 0 ? "text-success" : "text-destructive")}>{formatCompact(asset.profit ?? 0, true)}</p>
                            <p className="text-xs text-muted-foreground">{asset.roi === null ? "—" : formatPercent(asset.roi)}</p>
                          </div>
                        </div>
                      ))}
                      {list.items.length === 0 && <div className="py-6 text-center text-muted-foreground">暂无{list.positive ? "盈利" : "亏损"}资产</div>}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}

        {activeTab === "assets" && (
          <div className="space-y-4">
            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="搜索资产名称..." className="h-11 border-border bg-secondary pl-10 pr-10" />
                {search && (
                  <button type="button" aria-label="清空搜索" onClick={() => setSearch("")} className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="按资产分类筛选" value={category} onChange={(event) => setCategory(event.target.value)} className="h-11 min-w-32 rounded-md border border-border bg-secondary px-3 text-sm text-foreground">
                  <option value="all">全部类型</option>
                  {categoryTotals.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
                </select>
                {(category !== "all" || search) && (
                  <Button variant="ghost" onClick={() => { setCategory("all"); setSearch(""); }} className="text-muted-foreground">
                    <X className="h-4 w-4" />重置筛选
                  </Button>
                )}
                <span className="ml-auto text-sm text-muted-foreground">共 {filteredAssets.length} / {assets.length} 项</span>
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] caption-bottom text-sm">
                  <thead>
                    <tr className="border-b bg-secondary/50">
                      <th className="h-12 px-4 text-left font-medium">状态</th>
                      <th className="h-12 px-4 text-left font-medium">名称</th>
                      <th className="h-12 px-4 text-left font-medium">类型</th>
                      <th className="h-12 px-4 text-right font-medium">数量</th>
                      <th className="h-12 px-4 text-right font-medium">单价</th>
                      <th className="h-12 px-4 text-right font-medium">市值</th>
                      <th className="h-12 px-4 text-right font-medium">成本</th>
                      <th className="h-12 px-4 text-right font-medium">盈亏</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAssets.map((asset) => (
                      <tr key={asset.id} className={cn("border-b transition-colors last:border-0 hover:bg-secondary/30", asset.status === "cleared" && "opacity-60")}>
                        <td className="p-4">
                          <span className={cn("inline-flex rounded-md px-2 py-1 text-xs", asset.status === "holding" ? "bg-success/15 text-success" : "bg-secondary text-muted-foreground")}>
                            {asset.status === "holding" ? "持有中" : "已清仓"}
                          </span>
                        </td>
                        <td className="max-w-60 p-4 font-medium"><div className="truncate" title={asset.notes || asset.name}>{asset.name}</div></td>
                        <td className="p-4"><div>{asset.category}</div><div className="text-xs text-muted-foreground">{asset.type}</div></td>
                        <td className="p-4 text-right text-muted-foreground">{Number(asset.quantity || 0).toLocaleString("zh-CN", { maximumFractionDigits: 6 })}</td>
                        <td className="p-4 text-right text-muted-foreground">
                          {Number(asset.current_price || 0) !== 0 ? formatOriginal(Number(asset.current_price), asset.currency) : "—"}
                          {asset.quoteDate && <div className="text-xs">{asset.quoteDate.slice(5)}{asset.priceKind ? ` · ${asset.priceKind}` : ""}</div>}
                        </td>
                        <td className="p-4 text-right font-medium text-accent">
                          {formatCny(asset.value)}
                          {asset.currency !== "CNY" && <div className="text-xs font-normal text-muted-foreground">{formatOriginal(Number(asset.valuation || 0), asset.currency)}</div>}
                        </td>
                        <td className="p-4 text-right text-muted-foreground">{asset.cost === null ? <span className="text-warning">待补充</span> : formatCny(asset.cost)}</td>
                        <td className={cn("p-4 text-right font-medium", (asset.profit ?? 0) >= 0 ? "text-success" : "text-destructive")}>
                          {asset.category === "现金" ? <span className="text-muted-foreground">—</span> : asset.profit === null ? <span className="text-warning">待补充</span> : (
                            <>
                              <div>{formatCompact(asset.profit, true)}</div>
                              <div className="text-xs text-muted-foreground">{asset.roi === null ? (Number(asset.cost) < 0 ? "券商负成本口径" : "—") : formatPercent(asset.roi)}</div>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {filteredAssets.length === 0 && <div className="py-12 text-center text-muted-foreground">没有符合条件的资产</div>}
            </div>
          </div>
        )}

        {activeTab === "flows" && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <StatCard title="总流入" value={formatCny(flowTotals.inflow)} icon={ArrowUpRight} variant="profit" subtitle={`${data.fundingInflows.filter((flow) => flow.type === "inflow").length} 笔资金流入`} />
              <StatCard title="总流出" value={formatCny(flowTotals.outflow)} icon={ArrowDownLeft} variant="loss" subtitle={`${data.fundingInflows.filter((flow) => flow.type === "outflow").length} 笔资金流出`} />
            </div>
            <Card>
              <CardHeader><CardTitle className="text-lg">资金记录（{data.fundingInflows.length}）</CardTitle></CardHeader>
              <CardContent className="px-0 pb-0">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead><tr className="border-y bg-secondary/50 text-left"><th className="h-12 px-6 font-medium">日期</th><th className="h-12 px-4 font-medium">类型</th><th className="h-12 px-4 font-medium">来源／原因</th><th className="h-12 px-4 font-medium">说明</th><th className="h-12 px-6 text-right font-medium">金额</th></tr></thead>
                    <tbody>
                      {data.fundingInflows.map((flow) => (
                        <tr key={flow.id} className="border-b last:border-0 hover:bg-secondary/30">
                          <td className="px-6 py-4">{formatDate(flow.date)}</td>
                          <td className={cn("px-4 py-4 font-medium", flow.type === "inflow" ? "text-success" : "text-destructive")}>{flow.type === "inflow" ? "流入" : "流出"}</td>
                          <td className="px-4 py-4">{flow.source || flow.reason || "—"}</td>
                          <td className="max-w-96 px-4 py-4 text-muted-foreground">{flow.description || "—"}</td>
                          <td className={cn("px-6 py-4 text-right font-medium", flow.type === "inflow" ? "text-success" : "text-destructive")}>{flow.type === "inflow" ? "+" : "−"}{formatOriginal(Number(flow.amount || 0), flow.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "data" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Database className="h-5 w-5 text-accent" />备份内容</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">资产记录</span><strong>{data.meta.assetCount} 条</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">资金流向</span><strong>{data.meta.fundingInflowCount} 条</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">保险记录</span><strong>{data.meta.insuranceCount} 条</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">缺成本持仓</span><strong>{totals.unknownCost} 项</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">美元汇率</span><strong>1 USD = ¥{rates.USD}</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">港币汇率</span><strong>1 HKD = ¥{rates.HKD}</strong></div>
                <div className="flex justify-between gap-4"><span className="text-muted-foreground">日元汇率</span><strong>1 JPY = ¥{rates.JPY}</strong></div>
                <div className="border-t pt-3 text-muted-foreground">导出时间：{new Date(data.meta.exportedAt).toLocaleString("zh-CN")}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><FileJson className="h-5 w-5 text-accent" />原始 JSON 文件</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3 rounded-lg bg-success/10 p-3 text-sm text-success">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>完整字段已保留，文件不包含登录令牌、密码或会话信息。</span>
                </div>
                <p className="text-sm leading-6 text-muted-foreground">备份包括资产历史、账户现金流水、数量和成本。后续不会自动与主站同步。</p>
                <Button asChild className="w-full"><a href="/data/family-wealth-backup.json" download={downloadName}><Download className="h-4 w-4" />下载完整原始备份</a></Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </Layout>
  );
}
