import { useMemo, useState } from "react";
import type { RealEstateDTO } from "@shared/types";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Building2,
  Edit2,
  Home,
  Landmark,
  MapPin,
  Plus,
  Ruler,
  Trash2,
  WalletCards,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

const PROPERTY_TYPES = ["住宅", "公寓", "商铺", "车位", "土地", "其他"];
const CURRENCIES = ["CNY", "USD", "HKD", "AUD", "JPY"];

interface PropertyForm {
  name: string;
  propertyType: string;
  address: string;
  area: string;
  purchaseDate: string;
  purchasePrice: string;
  currentValue: string;
  currency: string;
  ownership: string;
  loanBalance: string;
  monthlyPayment: string;
  notes: string;
}

const emptyForm: PropertyForm = {
  name: "",
  propertyType: "住宅",
  address: "",
  area: "",
  purchaseDate: "",
  purchasePrice: "",
  currentValue: "",
  currency: "CNY",
  ownership: "",
  loanBalance: "",
  monthlyPayment: "",
  notes: "",
};

function money(value: string | number | undefined, currency = "CNY") {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export default function RealEstate() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<RealEstateDTO | null>(null);
  const [deleting, setDeleting] = useState<RealEstateDTO | null>(null);
  const [form, setForm] = useState<PropertyForm>(emptyForm);

  const { data: properties = [], isLoading, isError, refetch } = trpc.realEstate.list.useQuery();

  const onSaved = (message: string) => {
    refetch();
    setDialogOpen(false);
    setEditing(null);
    setForm(emptyForm);
    toast.success(message);
  };
  const onError = (error: { message: string }) => toast.error(error.message);

  const addMutation = trpc.realEstate.add.useMutation({ onError });
  const updateMutation = trpc.realEstate.update.useMutation({ onError });
  const deleteMutation = trpc.realEstate.delete.useMutation({
    onSuccess: () => {
      refetch();
      setDeleting(null);
      toast.success("房产已删除");
    },
    onError,
  });

  const stats = useMemo(() => {
    const currentValue = properties.reduce((sum, item) => sum + Number(item.currentValue || 0), 0);
    const loanBalance = properties.reduce((sum, item) => sum + Number(item.loanBalance || 0), 0);
    const monthlyPayment = properties.reduce((sum, item) => sum + Number(item.monthlyPayment || 0), 0);
    return { currentValue, loanBalance, monthlyPayment, netValue: currentValue - loanBalance };
  }, [properties]);

  const openDialog = (property?: RealEstateDTO) => {
    setEditing(property || null);
    setForm(property ? {
      name: property.name,
      propertyType: property.propertyType,
      address: property.address || "",
      area: property.area || "",
      purchaseDate: property.purchaseDate || "",
      purchasePrice: property.purchasePrice || "",
      currentValue: property.currentValue,
      currency: property.currency,
      ownership: property.ownership || "",
      loanBalance: property.loanBalance || "",
      monthlyPayment: property.monthlyPayment || "",
      notes: property.notes || "",
    } : emptyForm);
    setDialogOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error("请填写房产名称");
      return;
    }
    if (form.currentValue === "" || Number(form.currentValue) < 0 || !Number.isFinite(Number(form.currentValue))) {
      toast.error("请填写有效的当前估值");
      return;
    }
    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.id, ...form });
        onSaved("房产已更新");
      } else {
        await addMutation.mutateAsync(form);
        onSaved("房产已添加");
      }
    } catch {
      // The mutation's onError handler shows the API error message.
    }
  };

  const saving = addMutation.isPending || updateMutation.isPending;

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
              <Home className="h-7 w-7 text-primary" />
              房产管理
            </h1>
            <p className="mt-1 text-muted-foreground">记录家庭房产估值、贷款和持有情况</p>
          </div>
          <Button data-testid="add-property" onClick={() => openDialog()} className="gap-2">
            <Plus className="h-4 w-4" />
            新增房产
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">房产总估值</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{money(stats.currentValue)}</div><p className="mt-1 text-xs text-muted-foreground">共 {properties.length} 处房产</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">剩余贷款</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{money(stats.loanBalance)}</div><p className="mt-1 text-xs text-muted-foreground">按当前记录汇总</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">房产净值</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold text-primary">{money(stats.netValue)}</div><p className="mt-1 text-xs text-muted-foreground">估值减去剩余贷款</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">每月还贷</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{money(stats.monthlyPayment)}</div><p className="mt-1 text-xs text-muted-foreground">每月固定还款合计</p></CardContent>
          </Card>
        </div>

        {isLoading ? (
          <div className="flex h-56 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" /></div>
        ) : isError ? (
          <Card><CardContent className="flex flex-col items-center gap-4 py-12"><p>房产数据加载失败</p><Button variant="outline" onClick={() => refetch()}>重新加载</Button></CardContent></Card>
        ) : properties.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
              <Building2 className="h-10 w-10 text-muted-foreground" />
              <h2 className="text-lg font-semibold">还没有房产记录</h2>
              <p className="text-sm text-muted-foreground">添加自住房、投资房或车位，随时更新估值和贷款。</p>
              <Button variant="outline" onClick={() => openDialog()}>添加第一处房产</Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {properties.map(property => {
              const netValue = Number(property.currentValue || 0) - Number(property.loanBalance || 0);
              return (
                <Card key={property.id} data-testid={`property-card-${property.id}`}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle className="truncate text-lg">{property.name}</CardTitle>
                        <p className="mt-1 text-sm text-muted-foreground">{property.propertyType}{property.ownership ? ` · ${property.ownership}` : ""}</p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button data-testid={`edit-property-${property.id}`} aria-label={`编辑${property.name}`} variant="ghost" size="icon" onClick={() => openDialog(property)}><Edit2 className="h-4 w-4" /></Button>
                        <Button data-testid={`delete-property-${property.id}`} aria-label={`删除${property.name}`} variant="ghost" size="icon" onClick={() => setDeleting(property)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {property.address && <p className="flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{property.address}</p>}
                    <div>
                      <p className="text-sm text-muted-foreground">当前估值</p>
                      <p className="mt-1 text-2xl font-bold">{money(property.currentValue, property.currency)}</p>
                      <p className="mt-1 text-sm text-primary">净值 {money(netValue, property.currency)}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div><p className="text-muted-foreground">剩余贷款</p><p className="mt-1 font-medium">{property.loanBalance ? money(property.loanBalance, property.currency) : "无记录"}</p></div>
                      <div><p className="text-muted-foreground">每月还贷</p><p className="mt-1 font-medium">{property.monthlyPayment ? money(property.monthlyPayment, property.currency) : "无记录"}</p></div>
                      <div><p className="text-muted-foreground">购入价格</p><p className="mt-1 font-medium">{property.purchasePrice ? money(property.purchasePrice, property.currency) : "无记录"}</p></div>
                      <div><p className="text-muted-foreground">建筑面积</p><p className="mt-1 flex items-center gap-1 font-medium"><Ruler className="h-3.5 w-3.5" />{property.area ? `${property.area} ㎡` : "无记录"}</p></div>
                    </div>
                    {property.purchaseDate && <p className="text-sm text-muted-foreground">购入日期：{property.purchaseDate}</p>}
                    {property.notes && <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">{property.notes}</p>}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editing ? "编辑房产" : "新增房产"}</DialogTitle>
              <DialogDescription>带 * 的项目需要填写，金额按所选币种记录。</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="property-name">房产名称 *</Label><Input id="property-name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="如：悉尼自住房" required /></div>
                <div className="space-y-2"><Label>房产类型</Label><Select value={form.propertyType} onValueChange={value => setForm({ ...form, propertyType: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PROPERTY_TYPES.map(type => <SelectItem key={type} value={type}>{type}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2 sm:col-span-2"><Label htmlFor="property-address">地址</Label><Input id="property-address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} placeholder="城市、区域或详细地址" /></div>
                <div className="space-y-2"><Label htmlFor="property-current-value">当前估值 *</Label><Input id="property-current-value" type="number" min="0" step="0.01" value={form.currentValue} onChange={e => setForm({ ...form, currentValue: e.target.value })} placeholder="0.00" required /></div>
                <div className="space-y-2"><Label>币种</Label><Select value={form.currency} onValueChange={value => setForm({ ...form, currency: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map(currency => <SelectItem key={currency} value={currency}>{currency}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label htmlFor="property-loan">剩余贷款</Label><Input id="property-loan" type="number" min="0" step="0.01" value={form.loanBalance} onChange={e => setForm({ ...form, loanBalance: e.target.value })} placeholder="0.00" /></div>
                <div className="space-y-2"><Label htmlFor="property-payment">每月还贷</Label><Input id="property-payment" type="number" min="0" step="0.01" value={form.monthlyPayment} onChange={e => setForm({ ...form, monthlyPayment: e.target.value })} placeholder="0.00" /></div>
                <div className="space-y-2"><Label htmlFor="property-price">购入价格</Label><Input id="property-price" type="number" min="0" step="0.01" value={form.purchasePrice} onChange={e => setForm({ ...form, purchasePrice: e.target.value })} placeholder="0.00" /></div>
                <div className="space-y-2"><Label htmlFor="property-area">建筑面积（㎡）</Label><Input id="property-area" type="number" min="0" step="0.01" value={form.area} onChange={e => setForm({ ...form, area: e.target.value })} placeholder="如：120" /></div>
                <div className="space-y-2"><Label htmlFor="property-date">购入日期</Label><Input id="property-date" type="date" value={form.purchaseDate} onChange={e => setForm({ ...form, purchaseDate: e.target.value })} /></div>
                <div className="space-y-2"><Label htmlFor="property-ownership">持有情况</Label><Input id="property-ownership" value={form.ownership} onChange={e => setForm({ ...form, ownership: e.target.value })} placeholder="如：夫妻共同持有" /></div>
              </div>
              <div className="space-y-2"><Label htmlFor="property-notes">备注</Label><Textarea id="property-notes" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="贷款利率、出租情况或其他说明" rows={3} /></div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>取消</Button>
                <Button data-testid="property-submit" type="submit" disabled={saving}>{saving ? "保存中…" : editing ? "保存修改" : "添加房产"}</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <AlertDialog open={Boolean(deleting)} onOpenChange={open => !open && setDeleting(null)}>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>删除房产记录</AlertDialogTitle><AlertDialogDescription>确定删除“{deleting?.name}”吗？此操作无法撤销。</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>取消</AlertDialogCancel><AlertDialogAction data-testid="confirm-delete-property" className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleting && deleteMutation.mutate({ id: deleting.id })} disabled={deleteMutation.isPending}>{deleteMutation.isPending ? "删除中…" : "确认删除"}</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
}
