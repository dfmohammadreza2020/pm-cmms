'use client';
import React, { useMemo } from 'react';
import { useUIStore, useEquipmentStore, useWOStore, useMRStore, useLogStore, useWOInvoiceStore, usePMStore } from '@/lib/store';
import { Wrench, AlertTriangle, CheckCircle2, Clock, TrendingUp, Package, Users, Activity, Factory, FileText, Hammer, BarChart3, DollarSign } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, AreaChart, Area } from 'recharts';
import { toPersianDigits, formatJalali, getJalaliParts } from '@/lib/utils';

export default function DashboardPage() {
  const { setCurrentPage, setPageTitle } = useUIStore();
  const { equipment } = useEquipmentStore();
  const { workOrders } = useWOStore();
  const { requests } = useMRStore();
  const { logs } = useLogStore();
  const { invoices } = useWOInvoiceStore();
  const { pmPlans } = usePMStore();

  const leafCount = equipment.filter(e => e.isLeaf).length;
  const activeWO = workOrders.filter(w => w.status === 'in_progress').length;
  const openWO = workOrders.filter(w => w.status === 'open').length;
  const completedWO = workOrders.filter(w => w.status === 'completed').length;
  const pendingRequests = requests.filter(r => r.status === 'pending').length;
  const pmWO = workOrders.filter(w => w.type === 'preventive').length;
  const cmWO = workOrders.filter(w => w.type === 'corrective' || w.type === 'emergency').length;

  // Real cost calculations from work orders and invoices
  const totalInvoiceCost = invoices.reduce((s, inv) => s + inv.total, 0);
  const totalLogCost = logs.reduce((s, l) => s + (l.cost || 0), 0);
  const totalWOCost = workOrders.reduce((s, w) => s + (w.totalCost || w.laborCost || 0) + (w.partsCost || 0), 0);
  const totalCost = totalInvoiceCost + totalLogCost + totalWOCost;

  // Cost by equipment (top 10)
  const costByEquipment = useMemo(() => {
    const map = new Map<number, { name: string; cost: number; repairs: number }>();
    logs.forEach(l => {
      if (!map.has(l.equipmentId)) {
        const eq = equipment.find(e => e.id === l.equipmentId);
        map.set(l.equipmentId, { name: eq?.name || '?', cost: 0, repairs: 0 });
      }
      const d = map.get(l.equipmentId)!;
      d.cost += (l.cost || 0);
      if (l.activityType === 'repair') d.repairs++;
    });
    workOrders.forEach(w => {
      if (w.equipmentId && w.totalCost) {
        if (!map.has(w.equipmentId)) {
          const eq = equipment.find(e => e.id === w.equipmentId);
          map.set(w.equipmentId, { name: eq?.name || '?', cost: 0, repairs: 0 });
        }
        map.get(w.equipmentId)!.cost += w.totalCost;
      }
    });
    return Array.from(map.values()).sort((a, b) => b.cost - a.cost).slice(0, 8);
  }, [logs, workOrders, equipment]);

  // Monthly trend (last 6 months)
  const trendData = useMemo(() => {
    const months: Record<string, { name: string; pm: number; cm: number; cost: number }> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now); d.setMonth(d.getMonth() - i);
      const { jy, jm } = getJalaliParts(d);
      months[`${jy}-${String(jm).padStart(2, '0')}`] = { name: `${jy}/${String(jm).padStart(2, '0')}`, pm: 0, cm: 0, cost: 0 };
    }
    workOrders.forEach(wo => {
      if (!wo.scheduledDate) return;
      const d = new Date(wo.scheduledDate);
      const { jy, jm } = getJalaliParts(d);
      const key = `${jy}-${String(jm).padStart(2, '0')}`;
      if (months[key]) {
        if (wo.type === 'preventive') months[key].pm++;
        else months[key].cm++;
        months[key].cost += (wo.totalCost || 0);
      }
    });
    return Object.values(months);
  }, [workOrders]);

  // WO status breakdown
  const statusData = [
    { name: 'باز', value: openWO, color: '#3b82f6' },
    { name: 'در حال انجام', value: activeWO, color: '#f59e0b' },
    { name: 'تکمیل شده', value: completedWO, color: '#22c55e' },
  ];

  // PM vs CM
  const pmCmData = [
    { name: 'PM (پیشگیرانه)', value: pmWO, color: '#D4A555' },
    { name: 'CM (اصلاحی/اضطراری)', value: cmWO, color: '#ef4444' },
  ];

  const goTo = (page: string, title: string) => { setCurrentPage(page); setPageTitle(title); };

  const stats = [
    { label: 'کل تجهیزات', value: toPersianDigits(leafCount), icon: Factory, page: 'equipment', title: 'درخت تجهیزات', color: '#3b82f6' },
    { label: 'دستور کار باز', value: toPersianDigits(openWO), icon: Wrench, page: 'workorders', title: 'دستور کارها', color: '#f59e0b' },
    { label: 'در حال انجام', value: toPersianDigits(activeWO), icon: Activity, page: 'workorders', title: 'دستور کارها', color: '#f97316' },
    { label: 'تکمیل شده', value: toPersianDigits(completedWO), icon: CheckCircle2, page: 'workorders', title: 'دستور کارها', color: '#22c55e' },
    { label: 'درخواست‌های در انتظار', value: toPersianDigits(pendingRequests), icon: FileText, page: 'requests', title: 'درخواست تعمیرات', color: '#ef4444' },
    { label: 'هزینه کل (ریال)', value: totalCost > 0 ? toPersianDigits((totalCost / 1000000).toFixed(1)) + 'M' : '۰', icon: DollarSign, page: 'reports', title: 'گزارشات', color: '#8b5cf6' },
  ];

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map((s, idx) => {
          const Icon = s.icon;
          return (
            <div key={idx} className="stat-card" onClick={() => goTo(s.page, s.title)}>
              <div className="w-11 h-11 rounded-lg flex items-center justify-center mb-3" style={{ background: `${s.color}20` }}>
                <Icon size={22} style={{ color: s.color }} />
              </div>
              <div className="text-2xl font-bold" style={{ color: s.color }}>{s.value}</div>
              <div className="text-xs text-[var(--foreground-muted)] mt-1">{s.label}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Monthly trend */}
        <div className="lg:col-span-2 card">
          <h3 className="font-bold mb-4 flex items-center gap-2"><TrendingUp size={18} className="text-[var(--gold)]" /> روند دستور کارها (۶ ماه اخیر)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="name" stroke="var(--foreground-muted)" fontSize={12} />
              <YAxis stroke="var(--foreground-muted)" fontSize={12} />
              <Tooltip contentStyle={{ background: 'var(--background-card)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--foreground)' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="pm" name="PM" fill="#D4A555" radius={[4, 4, 0, 0]} />
              <Bar dataKey="cm" name="CM" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* WO Status pie */}
        <div className="card">
          <h3 className="font-bold mb-4 flex items-center gap-2"><BarChart3 size={18} className="text-[var(--gold)]" /> وضعیت دستور کارها</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={statusData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2} dataKey="value">
                {statusData.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip contentStyle={{ background: 'var(--background-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-2">
            <h4 className="font-bold text-sm mb-2">PM vs CM</h4>
            <div className="flex gap-4">
              <div className="flex items-center gap-2 text-sm"><div className="w-3 h-3 rounded-full bg-[#D4A555]" /><span>PM: {toPersianDigits(pmWO)}</span></div>
              <div className="flex items-center gap-2 text-sm"><div className="w-3 h-3 rounded-full bg-[#ef4444]" /><span>CM: {toPersianDigits(cmWO)}</span></div>
            </div>
          </div>
        </div>
      </div>

      {/* Cost analysis */}
      {costByEquipment.length > 0 && (
        <div className="card">
          <h3 className="font-bold mb-4 flex items-center gap-2"><DollarSign size={18} className="text-[var(--gold)]" /> تجهیزات پرهزینه (هزینه نگهداری - ریال)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={costByEquipment} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis type="number" stroke="var(--foreground-muted)" fontSize={11} tickFormatter={v => `${Math.round(v / 1000000)}M`} />
              <YAxis type="category" dataKey="name" stroke="var(--foreground-muted)" fontSize={11} width={150} />
              <Tooltip contentStyle={{ background: 'var(--background-card)', border: '1px solid var(--border)', borderRadius: 8 }} formatter={(v: any) => `${Number(v).toLocaleString()} ریال`} />
              <Bar dataKey="cost" name="هزینه" fill="#D4A555" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Recent WOs */}
      <div className="card">
        <h3 className="font-bold mb-4 flex items-center gap-2"><Clock size={18} className="text-[var(--gold)]" /> آخرین دستور کارها</h3>
        <div className="space-y-2">
          {workOrders.slice(-8).reverse().map(wo => {
            const eq = equipment.find(e => e.id === wo.equipmentId);
            const statusMap: any = { open: { l: 'باز', c: 'badge-info' }, in_progress: { l: 'انجام', c: 'badge-warning' }, completed: { l: 'تکمیل', c: 'badge-success' }, on_hold: { l: 'انتظار', c: 'badge-neutral' }, cancelled: { l: 'لغو', c: 'badge-danger' } };
            const st = statusMap[wo.status] || { l: wo.status, c: 'badge-neutral' };
            return (
              <div key={wo.id} className="flex items-center gap-3 p-3 rounded-lg bg-[var(--background-secondary)]">
                <div className={`w-2 h-2 rounded-full ${wo.type === 'preventive' ? 'bg-[var(--gold)]' : 'bg-[var(--danger)]'}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{wo.title}</div>
                  <div className="text-xs text-[var(--foreground-muted)]">{eq?.name} - {wo.woNumber}</div>
                </div>
                <div className="text-xs text-[var(--foreground-muted)]">{formatJalali(wo.scheduledDate)}</div>
                <span className={`badge ${st.c}`}>{st.l}</span>
              </div>
            );
          })}
          {workOrders.length === 0 && <div className="text-center py-4 text-[var(--foreground-muted)]">دستور کاری ثبت نشده است.</div>}
        </div>
      </div>
    </div>
  );
}
