import { useMemo, useState } from "react";
import type { MajorExpenseDTO } from "@shared/types";
import Layout from "@/components/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
  CalendarDays,
  Edit2,
  Plus,
  ReceiptText,
  Repeat2,
  Trash2,
  Wallet,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { getLocalDateInput } from "@/lib/date";
import { toast } from "sonner";

const CATEGORIES = ["住房", "教育", "医疗", "保险", "交通", "旅行", "赡养", "大额消费", "其他"];
const CURRENCIES = ["CNY", "USD", "HKD", "AUD", "JPY"];
const PAYMENT_METHODS = ["银行转账", "信用卡", "现金", "自动扣款", "其他"];

interface ExpenseForm {
  expenseDate: string;
  title: string;
  category: string;
  amount: string;
  currency: string;
  paymentMethod: string;
  familyMember: string;
  isRecurring: boolean;
  notes: string;
}

function createEmptyForm(): ExpenseForm {
  return {
    expenseDate: getLocalDateInput(),
    title: "",
    category: "住房",
    amount: "",
    currency: "CNY",
    paymentMethod: "银行转账",
    familyMember: "",
    isRecurring: false,
    notes: "",
  };
}

function money(value: string | number | undefined, currency = "CNY") {
  const amount = Number(value || 0);
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export default function MajorExpenses() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MajorExpenseDTO | null>(null);
  const [deleting, setDeleting] = useState<MajorExpenseDTO | null>(null);
  const [form, setForm] = useState<ExpenseForm>(createEmptyForm);
  const [categoryFilter, setCategoryFilter] = useState("全部");
  const [yearFilter, setYearFilter] = useState("全部");

  const { data: expenses = [], isLoading, isError, refetch } = trpc.majorExpenses.list.useQuery();
  const onSaved = (message: string) => {
    refetch();
    setDialogOpen(false);
    setEditing(null);
    setForm(createEmptyForm());
    toast.success(message);
  };
  const onError = (error: { message: string }) => toast.error(error.message);

  const addMutation = trpc.majorExpenses.add.useMutation({ onError });
  const updateMutation = trpc.majorExpenses.update.useMutation({ onError });
  const deleteMutation = trpc.majorExpenses.delete.useMutation({
    onSuccess: () => {
      refetch();
      setDeleting(null);
      toast.success("开支已删除");
    },
    onError,
  });

  const years = useMemo(() => Array.from(new Set(expenses.map(item => item.expenseDate.slice(0, 4)))).sort().reverse(), [expenses]);
  const filteredExpenses = useMemo(() => expenses.filter(item => {
    const categoryMatches = categoryFilter === "全部" || item.category === categoryFilter;
    const yearMatches = yearFilter === "全部" || item.expenseDate.startsWith(yearFilter);
    return categoryMatches && yearMatches;
  }), [expenses, categoryFilter, yearFilter]);

  const stats = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear().toString();
    const month = `${year}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const total = filteredExpenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const yearly = expenses.filter(item => item.expenseDate.startsWith(year)).reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const monthly = expenses.filter(item => item.expenseDate.startsWith(month)).reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const recurring = expenses.filter(item => item.isRecurring).length;
    return { total, yearly, monthly, recurring };
  }, [expenses, filteredExpenses]);

  const openDialog = (expense?: MajorExpenseDTO) => {
    setEditing(expense || null);
    setForm(expense ? {
      expenseDate: expense.expenseDate,
      title: expense.title,
      category: expense.category,
      amount: expense.amount,
      currency: expense.currency,
      paymentMethod: expense.paymentMethod || "银行转账",
      familyMember: expense.familyMember || "",
      isRecurring: expense.isRecurring,
      notes: expense.notes || "",
    } : createEmptyForm());
    setDialogOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.title.trim()) {
      toast.error("请填写开支项目");
      return;
    }
    if (form.amount === "" || Number(form.amount) <= 0 || !Number.isFinite(Number(form.amount))) {
      toast.error("请填写大于 0 的有效金额");
      return;
    }
    if (!form.expenseDate) {
      toast.error("请选择开支日期");
      return;
    }
    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.id, ...form });
        onSaved("开支已更新");
      } else {
        await addMutation.mutateAsync(form);
        onSaved("开支已记录");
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
            <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground"><ReceiptText className="h-7 w-7 text-primary" />家庭重点开支</h1>
            <p className="mt-1 text-muted-foreground">集中记录大额支出和固定开支，随时修改流水</p>
          </div>
          <Button data-testid="add-expense" onClick={() => openDialog()} className="gap-2"><Plus className="h-4 w-4" />记录开支</Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">当前筛选合计</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{money(stats.total)}</div><p className="mt-1 text-xs text-muted-foreground">{filteredExpenses.length} 条流水</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">本年开支</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{money(stats.yearly)}</div><p className="mt-1 text-xs text-muted-foreground">{new Date().getFullYear()} 年累计</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">本月开支</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold text-primary">{money(stats.monthly)}</div><p className="mt-1 text-xs text-muted-foreground">{new Date().getMonth() + 1} 月重点开支</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">固定开支</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{stats.recurring} 项</div><p className="mt-1 text-xs text-muted-foreground">房贷、保费等重复项目</p></CardContent></Card>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="w-full sm:w-44"><Select value={yearFilter} onValueChange={setYearFilter}><SelectTrigger aria-label="按年份筛选"><SelectValue placeholder="全部年份" /></SelectTrigger><SelectContent><SelectItem value="全部">全部年份</SelectItem>{years.map(year => <SelectItem key={year} value={year}>{year} 年</SelectItem>)}</SelectContent></Select></div>
          <div className="w-full sm:w-44"><Select value={categoryFilter} onValueChange={setCategoryFilter}><SelectTrigger aria-label="按分类筛选"><SelectValue placeholder="全部分类" /></SelectTrigger><SelectContent><SelectItem value="全部">全部分类</SelectItem>{CATEGORIES.map(category => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectContent></Select></div>
          {(yearFilter !== "全部" || categoryFilter !== "全部") && <Button variant="ghost" onClick={() => { setYearFilter("全部"); setCategoryFilter("全部"); }}>清除筛选</Button>}
        </div>

        {isLoading ? (
          <div className="flex h-56 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary" /></div>
        ) : isError ? (
          <Card><CardContent className="flex flex-col items-center gap-4 py-12"><p>开支数据加载失败</p><Button variant="outline" onClick={() => refetch()}>重新加载</Button></CardContent></Card>
        ) : filteredExpenses.length === 0 ? (
          <Card><CardContent className="flex flex-col items-center gap-3 py-16 text-center"><Wallet className="h-10 w-10 text-muted-foreground" /><h2 className="text-lg font-semibold">{expenses.length === 0 ? "还没有重点开支记录" : "没有符合筛选条件的记录"}</h2><p className="text-sm text-muted-foreground">{expenses.length === 0 ? "记录房贷、学费、医疗费或其他大额支出。" : "调整年份或分类后再查看。"}</p>{expenses.length === 0 && <Button variant="outline" onClick={() => openDialog()}>记录第一笔开支</Button>}</CardContent></Card>
        ) : (
          <div className="space-y-3">
            {filteredExpenses.map(expense => (
              <Card key={expense.id} data-testid={`expense-card-${expense.id}`}>
                <CardContent className="p-4 sm:p-5">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-semibold">{expense.title}</h2>
                        <Badge variant="secondary">{expense.category}</Badge>
                        {expense.isRecurring && <Badge variant="outline" className="gap-1"><Repeat2 className="h-3 w-3" />固定开支</Badge>}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{expense.expenseDate}</span>
                        {expense.familyMember && <span>成员：{expense.familyMember}</span>}
                        {expense.paymentMethod && <span>{expense.paymentMethod}</span>}
                      </div>
                      {expense.notes && <p className="mt-2 text-sm text-muted-foreground">{expense.notes}</p>}
                    </div>
                    <div className="flex items-center justify-between gap-4 md:justify-end">
                      <div className="text-left md:text-right"><p className="text-xs text-muted-foreground">支出金额</p><p className="mt-1 text-xl font-bold text-destructive">-{money(expense.amount, expense.currency)}</p></div>
                      <div className="flex shrink-0 gap-1">
                        <Button data-testid={`edit-expense-${expense.id}`} aria-label={`编辑${expense.title}`} variant="ghost" size="icon" onClick={() => openDialog(expense)}><Edit2 className="h-4 w-4" /></Button>
                        <Button data-testid={`delete-expense-${expense.id}`} aria-label={`删除${expense.title}`} variant="ghost" size="icon" onClick={() => setDeleting(expense)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader><DialogTitle>{editing ? "编辑重点开支" : "记录重点开支"}</DialogTitle><DialogDescription>记录实际支付日期和金额，固定开支可单独标记。</DialogDescription></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2"><Label htmlFor="expense-title">开支项目 *</Label><Input id="expense-title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="如：房屋贷款、孩子学费" required /></div>
                <div className="space-y-2"><Label htmlFor="expense-date">支付日期 *</Label><Input id="expense-date" type="date" value={form.expenseDate} onChange={e => setForm({ ...form, expenseDate: e.target.value })} required /></div>
                <div className="space-y-2"><Label>开支分类</Label><Select value={form.category} onValueChange={value => setForm({ ...form, category: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CATEGORIES.map(category => <SelectItem key={category} value={category}>{category}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label htmlFor="expense-amount">金额 *</Label><Input id="expense-amount" type="number" min="0.01" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} placeholder="0.00" required /></div>
                <div className="space-y-2"><Label>币种</Label><Select value={form.currency} onValueChange={value => setForm({ ...form, currency: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{CURRENCIES.map(currency => <SelectItem key={currency} value={currency}>{currency}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label>支付方式</Label><Select value={form.paymentMethod} onValueChange={value => setForm({ ...form, paymentMethod: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PAYMENT_METHODS.map(method => <SelectItem key={method} value={method}>{method}</SelectItem>)}</SelectContent></Select></div>
                <div className="space-y-2"><Label htmlFor="expense-member">家庭成员</Label><Input id="expense-member" value={form.familyMember} onChange={e => setForm({ ...form, familyMember: e.target.value })} placeholder="如：本人、配偶、孩子" /></div>
                <div className="space-y-2 sm:col-span-2"><Label>开支频率</Label><Select value={form.isRecurring ? "recurring" : "once"} onValueChange={value => setForm({ ...form, isRecurring: value === "recurring" })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="once">一次性开支</SelectItem><SelectItem value="recurring">固定／重复开支</SelectItem></SelectContent></Select></div>
              </div>
              <div className="space-y-2"><Label htmlFor="expense-notes">备注</Label><Textarea id="expense-notes" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} placeholder="账期、合同或其他补充信息" rows={3} /></div>
              <DialogFooter><Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>取消</Button><Button data-testid="expense-submit" type="submit" disabled={saving}>{saving ? "保存中…" : editing ? "保存修改" : "保存开支"}</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <AlertDialog open={Boolean(deleting)} onOpenChange={open => !open && setDeleting(null)}>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>删除开支记录</AlertDialogTitle><AlertDialogDescription>确定删除“{deleting?.title}”这条流水吗？此操作无法撤销。</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>取消</AlertDialogCancel><AlertDialogAction data-testid="confirm-delete-expense" className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleting && deleteMutation.mutate({ id: deleting.id })} disabled={deleteMutation.isPending}>{deleteMutation.isPending ? "删除中…" : "确认删除"}</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Layout>
  );
}
