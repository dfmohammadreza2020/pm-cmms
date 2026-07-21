'use client';
import React, { useMemo } from 'react';
import { useEquipmentStore, useWOStore, useLogStore, usePMStore, useEquipmentPassportStore, useTechnicalPersonnelStore, useCAStore, useMRStore, useSparePartStore, useSupplierStore } from '@/lib/store';
import { useAuthStore } from '@/lib/auth';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { toPersianDigits } from '@/lib/utils';
import { Factory, Package, Wrench, Calendar, Activity, Users, CheckCircle2, AlertCircle, Database, TrendingUp, FileText, Shield } from 'lucide-react';

export default function MigrationDashboard() {
  const { equipment } = useEquipmentStore();
  const { workOrders } = useWOStore();
  const { logs } = useLogStore();
  const { pmPlans } = usePMStore();
  const { parts, pmOperations, maintenanceRecords, pmPlansFull, calibrations } = useEquipmentPassportStore();
  const { technicalPersonnel } = useTechnicalPersonnelStore();
  const { actions: correctiveActions } = useCAStore();
  const { requests } = useMRStore();
  const { spareParts } = useSparePartStore();
  const { suppliers } = useSupplierStore();
  const { users } = useAuthStore();

  const leafEquipment = equipment.filter(e => e.isLeaf);
  const factories = equipment.filter(e => e.nodeType === 'factory');
  const categories = equipment.filter(e => e.nodeType === 'category');
  const subsystems = equipment.filter(e => !e.isLeaf && e.nodeType !== 'company' && e.nodeType !== 'factory');

  // Per-factory stats
  const factoryStats = useMemo(() => {
    return factories.map(f => {
      const childIds = new Set<number>();
      const collect = (pid: number) => {
        equipment.filter(e => e.parentId === pid).forEach(c => { childIds.add(c.id); collect(c.id); });
      };
      collect(f.id);
      const eqCount = equipment.filter(e => childIds.has(e.id) && e.isLeaf).length;
      const partsCount = parts.filter(p => childIds.has(p.equipmentId)).length;
      const pmOpsCount = pmOperations.filter(p => childIds.has(p.equipmentId)).length;
      const recordsCount = maintenanceRecords.filter(r => childIds.has(r.equipmentId)).length;
      const calCount = calibrations.filter(c => childIds.has(c.equipmentId)).length;
      const woCount = workOrders.filter(w => w.equipmentId && childIds.has(w.equipmentId)).length;

      // Completeness: equipment with at least name + location + one PM operation
      const complete = equipment.filter(e => childIds.has(e.id) && e.isLeaf && e.name && (e.location || e.manufacturer)).length;
      const progress = eqCount > 0 ? Math.round((complete / eqCount) * 100) : 0;

      return { name: f.name, id: f.id, eqCount, partsCount, pmOpsCount, recordsCount, calCount, woCount, progress };
    });
  }, [equipment, parts, pmOperations, maintenanceRecords, calibrations, workOrders, factories]);

  // Incomplete data detection
  const incompleteEquipment = leafEquipment.filter(e => !e.manufacturer || !e.location || !e.serialNumber);
  const confirmedEquipment = leafEquipment.filter(e => e.manufacturer && e.location && e.serialNumber && e.feCode);

  // Overall stats
  const totalStats = [
    { label: 'تجهیزات ثبت شده', value: leafEquipment.length, icon: Factory, color: '#D4A555' },
    { label: 'زیرسیستم‌ها و واحدها', value: subsystems.length, icon: Database, color: '#3b82f6' },
    { label: 'قطعات تعریف شده', value: parts.length, icon: Package, color: '#8b5cf6' },
    { label: 'برنامه‌های PM', value: pmPlans.length + pmPlansFull.length, icon: Calendar, color: '#22c55e' },
    { label: 'سوابق نگهداری', value: logs.length + maintenanceRecords.length, icon: Activity, color: '#f59e0b' },
    { label: 'دستور کارها', value: workOrders.length, icon: Wrench, color: '#ef4444' },
    { label: 'درخواست تعمیرات', value: requests.length, icon: FileText, color: '#06b6d4' },
    { label: 'عملیات نگهداری', value: pmOperations.length, icon: Wrench, color: '#ec4899' },
    { label: 'کالیبراسیون‌ها', value: calibrations.length, icon: TrendingUp, color: '#14b8a6' },
    { label: 'اقدامات اصلاحی', value: correctiveActions.length, icon: Shield, color: '#f97316' },
    { label: 'پرسنل فنی', value: technicalPersonnel.length, icon: Users, color: '#6366f1' },
    { label: 'کاربران سیستم', value: users.length, icon: Users, color: '#a855f7' },
    { label: 'قطعات یدکی انبار', value: spareParts.length, icon: Package, color: '#0ea5e9' },
    { label: 'تامین‌کنندگان', value: suppliers.length, icon: Factory, color: '#84cc16' },
    { label: 'اطلاعات تأیید شده', value: confirmedEquipment.length, icon: CheckCircle2, color: '#22c55e' },
    { label: 'اطلاعات ناقص', value: incompleteEquipment.length, icon: AlertCircle, color: '#ef4444' },
  ];

  // Chart: equipment per factory
  const factoryChartData = factoryStats.map(f => ({ name: f.name.replace('بسپار', 'B').slice(0, 10), تجهیزات: f.eqCount, قطعات: f.partsCount, WO: f.woCount }));

  // Chart: data completeness
  const completenessData = [
    { name: 'تکمیل شده', value: confirmedEquipment.length, color: '#22c55e' },
    { name: 'ناقص', value: incompleteEquipment.length, color: '#f59e0b' },
    { name: 'بدون اطلاعات', value: Math.max(0, leafEquipment.length - confirmedEquipment.length - incompleteEquipment.length), color: '#ef4444' },
  ].filter(d => d.value > 0);

  const overallProgress = leafEquipment.length > 0 ? Math.round((confirmedEquipment.length / leafEquipment.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="section-title mb-0">داشبورد مهاجرت اطلاعات</h2>
        <div className="flex items-center gap-3">
          <div className="text-sm text-[var(--foreground-muted)]">پیشرفت کلی:</div>
          <div className="flex items-center gap-2">
            <div className="w-40 h-3 bg-[var(--background-elevated)] rounded-full overflow-hidden">
              <div className="h-full rounded-full transition-all" style={{ width: `${overallProgress}%`, background: overallProgress > 80 ? '#22c55e' : overallProgress > 50 ? '#f59e0b' : '#ef4444' }} />
            </div>
            <span className="font-bold text-lg" style={{ color: overallProgress > 80 ? '#22c55e' : overallProgress > 50 ? '#f59e0b' : '#ef4444' }}>{toPersianDigits(overallProgress)}٪</span>
          </div>
        </div>
      </div>

      {/* Main Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {totalStats.map((s, idx) => {
          const Icon = s.icon;
          return (
            <div key={idx} className="stat-card !p-4">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${s.color}20` }}>
                  <Icon size={16} style={{ color: s.color }} />
                </div>
              </div>
              <div className="text-2xl font-bold" style={{ color: s.color }}>{toPersianDigits(s.value)}</div>
              <div className="text-[10px] text-[var(--foreground-muted)] mt-1 leading-tight">{s.label}</div>
            </div>
          );
        })}
      </div>

      {/* Factory Progress */}
      <div className="card">
        <h3 className="font-bold mb-4 flex items-center gap-2"><Factory size={18} className="text-[var(--gold)]" /> درصد پیشرفت هر کارخانه</h3>
        <div className="space-y-3">
          {factoryStats.map(f => (
            <div key={f.id} className="p-3 bg-[var(--background-secondary)] rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <div className="font-bold text-sm">{f.name}</div>
                <span className="font-bold" style={{ color: f.progress > 80 ? '#22c55e' : f.progress > 50 ? '#f59e0b' : '#ef4444' }}>{toPersianDigits(f.progress)}٪</span>
              </div>
              <div className="w-full h-2.5 bg-[var(--background-elevated)] rounded-full overflow-hidden mb-2">
                <div className="h-full rounded-full transition-all" style={{ width: `${f.progress}%`, background: f.progress > 80 ? '#22c55e' : f.progress > 50 ? '#f59e0b' : '#ef4444' }} />
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-[var(--foreground-muted)]">
                <span>🔧 {toPersianDigits(f.eqCount)} تجهیز</span>
                <span>📦 {toPersianDigits(f.partsCount)} قطعه</span>
                <span>⚙️ {toPersianDigits(f.pmOpsCount)} عملیات PM</span>
                <span>📋 {toPersianDigits(f.woCount)} دستور کار</span>
                <span>📜 {toPersianDigits(f.recordsCount)} سابقه</span>
                <span>🎯 {toPersianDigits(f.calCount)} کالیبراسیون</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Equipment per factory chart */}
        <div className="card">
          <h3 className="font-bold mb-4">توزیع تجهیزات در کارخانه‌ها</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={factoryChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="name" stroke="var(--foreground-muted)" fontSize={11} />
              <YAxis stroke="var(--foreground-muted)" fontSize={11} />
              <Tooltip contentStyle={{ background: 'var(--background-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="تجهیزات" fill="#D4A555" radius={[4, 4, 0, 0]} />
              <Bar dataKey="قطعات" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="WO" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Completeness pie */}
        <div className="card">
          <h3 className="font-bold mb-4">وضعیت تکمیل اطلاعات تجهیزات</h3>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={completenessData} cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={3} dataKey="value">
                {completenessData.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie>
              <Tooltip contentStyle={{ background: 'var(--background-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="text-center text-sm mt-2 text-[var(--foreground-muted)]">
            از {toPersianDigits(leafEquipment.length)} تجهیز: {toPersianDigits(confirmedEquipment.length)} تأیید شده • {toPersianDigits(incompleteEquipment.length)} ناقص
          </div>
        </div>
      </div>

      {/* Incomplete items */}
      {incompleteEquipment.length > 0 && (
        <div className="card">
          <h3 className="font-bold mb-4 flex items-center gap-2"><AlertCircle size={18} className="text-[var(--warning)]" /> تجهیزات با اطلاعات ناقص ({toPersianDigits(incompleteEquipment.length)})</h3>
          <div className="table-container max-h-64 overflow-y-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>نام تجهیز</th>
                  <th>کد</th>
                  <th>فیلدهای ناقص</th>
                </tr>
              </thead>
              <tbody>
                {incompleteEquipment.slice(0, 20).map((e, idx) => {
                  const missing: string[] = [];
                  if (!e.manufacturer) missing.push('سازنده');
                  if (!e.location) missing.push('محل');
                  if (!e.serialNumber) missing.push('سریال');
                  if (!e.feCode) missing.push('شناسنامه');
                  return (
                    <tr key={e.id}>
                      <td>{toPersianDigits(idx + 1)}</td>
                      <td className="font-medium">{e.name}</td>
                      <td className="font-mono text-xs">{e.feCode || e.pmCode || '-'}</td>
                      <td><div className="flex flex-wrap gap-1">{missing.map(m => <span key={m} className="badge badge-warning text-[10px]">{m}</span>)}</div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
