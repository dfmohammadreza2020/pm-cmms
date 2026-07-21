'use client';
import React, { useState, useMemo } from 'react';
import { useEquipmentStore, useWOStore, useLogStore, useEquipmentPassportStore, useWOInvoiceStore } from '@/lib/store';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line } from 'recharts';
import { Search, Filter, Download, Printer, FileText, Calendar, Wrench, DollarSign, Activity, Clock, AlertTriangle, TrendingUp, X } from 'lucide-react';
import { toPersianDigits, formatJalali, getJalaliParts, exportToExcel, printContent, buildTree } from '@/lib/utils';
import JalaliDateTimePicker from './JalaliDateTimePicker';

const REPORT_TYPES = [
  { id: 'pm', label: 'تعمیرات پیشگیرانه (PM)', icon: '🔧', color: '#D4A555' },
  { id: 'cm', label: 'تعمیرات اصلاحی (CM)', icon: '🛠️', color: '#ef4444' },
  { id: 'downtime', label: 'توقفات (Downtime)', icon: '⏱️', color: '#f59e0b' },
  { id: 'failures', label: 'سوابق خرابی', icon: '⚠️', color: '#ef4444' },
  { id: 'repair_cost', label: 'هزینه تعمیرات', icon: '💰', color: '#8b5cf6' },
  { id: 'parts_cost', label: 'هزینه قطعات', icon: '📦', color: '#06b6d4' },
  { id: 'service_cost', label: 'هزینه خدمات', icon: '🏢', color: '#ec4899' },
  { id: 'workorders', label: 'دستورکارها', icon: '📋', color: '#3b82f6' },
  { id: 'calibration', label: 'سوابق کالیبراسیون', icon: '🎯', color: '#14b8a6' },
  { id: 'mtbf', label: 'MTBF / MTTR', icon: '📊', color: '#D4A555' },
  { id: 'availability', label: 'Availability / OEE', icon: '📈', color: '#22c55e' },
  { id: 'full_history', label: 'تاریخچه کامل تجهیز', icon: '📖', color: '#6366f1' },
];

interface Props {
  onClose: () => void;
}

export default function EquipmentReportBuilder({ onClose }: Props) {
  const { equipment } = useEquipmentStore();
  const { workOrders } = useWOStore();
  const { logs } = useLogStore();
  const { maintenanceRecords, calibrations } = useEquipmentPassportStore();
  const { invoices } = useWOInvoiceStore();

  const [selectedEquipmentId, setSelectedEquipmentId] = useState<number | null>(null);
  const [reportType, setReportType] = useState<string>('full_history');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [showResults, setShowResults] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'chart'>('table');

  const tree = useMemo(() => buildTree(equipment), [equipment]);
  const selectedEq = equipment.find(e => e.id === selectedEquipmentId);

  // Collect all child equipment IDs
  const childIds = useMemo(() => {
    if (!selectedEquipmentId) return new Set(equipment.map(e => e.id));
    const ids = new Set<number>([selectedEquipmentId]);
    const collect = (pid: number) => {
      equipment.filter(e => e.parentId === pid).forEach(c => { ids.add(c.id); collect(c.id); });
    };
    collect(selectedEquipmentId);
    return ids;
  }, [selectedEquipmentId, equipment]);

  // Filter data by date range and equipment
  const filteredWOs = useMemo(() => {
    return workOrders.filter(w => {
      if (!childIds.has(w.equipmentId || 0)) return false;
      if (dateFrom && w.scheduledDate && w.scheduledDate < dateFrom) return false;
      if (dateTo && w.scheduledDate && w.scheduledDate > dateTo) return false;
      return true;
    });
  }, [workOrders, childIds, dateFrom, dateTo]);

  const filteredLogs = useMemo(() => {
    return logs.filter(l => {
      if (!childIds.has(l.equipmentId)) return false;
      if (dateFrom && l.performedDate < dateFrom) return false;
      if (dateTo && l.performedDate > dateTo) return false;
      return true;
    });
  }, [logs, childIds, dateFrom, dateTo]);

  const filteredRecords = useMemo(() => {
    return maintenanceRecords.filter(r => {
      if (!childIds.has(r.equipmentId)) return false;
      if (dateFrom && r.maintenanceDate && r.maintenanceDate < dateFrom) return false;
      if (dateTo && r.maintenanceDate && r.maintenanceDate > dateTo) return false;
      return true;
    });
  }, [maintenanceRecords, childIds, dateFrom, dateTo]);

  // KPIs
  const pmCount = filteredWOs.filter(w => w.type === 'preventive').length + filteredLogs.filter(l => l.activityType === 'pm').length;
  const cmCount = filteredWOs.filter(w => w.type === 'corrective' || w.type === 'emergency').length + filteredLogs.filter(l => l.activityType === 'repair').length;
  const totalCost = filteredWOs.reduce((s, w) => s + (w.totalCost || 0), 0) + filteredLogs.reduce((s, l) => s + (l.cost || 0), 0);
  const totalDowntime = filteredLogs.reduce((s, l) => s + (l.durationMinutes || 0), 0) + filteredRecords.reduce((s, r) => s + (r.downtimeMinutes || 0), 0);
  const repairs = filteredLogs.filter(l => l.activityType === 'repair');
  const mttr = repairs.length > 0 ? Math.round(repairs.reduce((s, l) => s + (l.durationMinutes || 0), 0) / repairs.length) : 0;
  const totalHours = Math.max(1, (filteredLogs.length + filteredWOs.length) * 40);
  const mtbf = repairs.length > 0 ? Math.round(totalHours / repairs.length) : totalHours;

  // Chart data
  const chartData = useMemo(() => {
    if (reportType === 'pm' || reportType === 'cm' || reportType === 'workorders' || reportType === 'full_history') {
      const byMonth: Record<string, { name: string; pm: number; cm: number }> = {};
      [...filteredWOs, ...filteredLogs.map(l => ({ ...l, type: l.activityType === 'pm' ? 'preventive' : 'corrective', scheduledDate: l.performedDate }))].forEach(item => {
        const d = new Date((item as any).scheduledDate || (item as any).performedDate || '');
        if (isNaN(d.getTime())) return;
        const { jy, jm } = getJalaliParts(d);
        const key = `${jy}/${String(jm).padStart(2, '0')}`;
        if (!byMonth[key]) byMonth[key] = { name: key, pm: 0, cm: 0 };
        if ((item as any).type === 'preventive' || (item as any).activityType === 'pm') byMonth[key].pm++;
        else byMonth[key].cm++;
      });
      return Object.values(byMonth).sort((a, b) => a.name.localeCompare(b.name));
    }
    if (reportType === 'repair_cost' || reportType === 'parts_cost' || reportType === 'service_cost') {
      const byEq: Record<number, { name: string; cost: number }> = {};
      filteredWOs.forEach(w => {
        if (!w.equipmentId) return;
        const eq = equipment.find(e => e.id === w.equipmentId);
        if (!byEq[w.equipmentId]) byEq[w.equipmentId] = { name: eq?.name || '?', cost: 0 };
        byEq[w.equipmentId].cost += (w.totalCost || 0);
      });
      filteredLogs.forEach(l => {
        const eq = equipment.find(e => e.id === l.equipmentId);
        if (!byEq[l.equipmentId]) byEq[l.equipmentId] = { name: eq?.name || '?', cost: 0 };
        byEq[l.equipmentId].cost += (l.cost || 0);
      });
      return Object.values(byEq).sort((a, b) => b.cost - a.cost).slice(0, 10);
    }
    return [];
  }, [reportType, filteredWOs, filteredLogs, equipment]);

  const generateReport = () => setShowResults(true);

  const handleExport = () => {
    const data = reportType.includes('cost') ? chartData : [...filteredWOs.map(w => ({
      شماره: w.woNumber, عنوان: w.title, نوع: w.type, وضعیت: w.status,
      تاریخ: w.scheduledDate ? formatJalali(w.scheduledDate) : '-',
      تجهیز: equipment.find(e => e.id === w.equipmentId)?.name || '-',
      هزینه: w.totalCost || 0,
    }))];
    exportToExcel(data as any[], `report-${reportType}-${new Date().toISOString().split('T')[0]}`);
  };

  const handlePrint = () => {
    const el = document.getElementById('report-results');
    if (!el) return;
    printContent(`گزارش ${REPORT_TYPES.find(r => r.id === reportType)?.label || ''}`, el.innerHTML);
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-stretch justify-center p-0 md:p-4">
      <div className="bg-[var(--background-card)] border border-[var(--border)] w-full h-full md:max-w-[1400px] md:max-h-[98vh] md:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-[var(--border)] bg-gradient-to-l from-[rgba(212,165,85,0.1)] to-transparent flex items-center justify-between">
          <h2 className="text-lg font-bold gold-text flex items-center gap-2"><Filter size={20} /> گزارش‌گیری پیشرفته تجهیزات</h2>
          <button className="btn btn-ghost !p-2" onClick={onClose}><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 md:p-6">
          {/* Filter Section */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-6">
            {/* Equipment selector */}
            <div className="lg:col-span-2">
              <label className="label">انتخاب تجهیز / واحد / کارخانه</label>
              <select className="select" value={selectedEquipmentId || ''} onChange={e => setSelectedEquipmentId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">-- همه تجهیزات --</option>
                {equipment.map(eq => (
                  <option key={eq.id} value={eq.id}>{'  '.repeat(eq.level || 0)}{eq.nodeType === 'factory' ? '🏭' : eq.nodeType === 'site' ? '📍' : eq.nodeType === 'unit' ? '🏢' : eq.nodeType === 'line' ? '⚙️' : '🔧'} {eq.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">از تاریخ</label>
              <JalaliDateTimePicker value={dateFrom} onChange={iso => setDateFrom(iso.split('T')[0])} showTime={false} />
            </div>
            <div>
              <label className="label">تا تاریخ</label>
              <JalaliDateTimePicker value={dateTo} onChange={iso => setDateTo(iso.split('T')[0])} showTime={false} />
            </div>
          </div>

          {/* Report type - dropdown list */}
          <div className="mb-6">
            <label className="label mb-2">نوع گزارش</label>
            <select className="select" value={reportType} onChange={e => setReportType(e.target.value)}>
              {REPORT_TYPES.map(rt => (
                <option key={rt.id} value={rt.id}>{rt.icon} {rt.label}</option>
              ))}
            </select>
          </div>

          <button className="btn btn-primary w-full !py-3 mb-6" onClick={generateReport}>
            <Filter size={16} /> تولید گزارش
          </button>

          {/* Results */}
          {showResults && (
            <div id="report-results">
              {/* KPI Summary */}
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
                <KpiBox label="PM انجام شده" value={toPersianDigits(pmCount)} color="#D4A555" />
                <KpiBox label="CM انجام شده" value={toPersianDigits(cmCount)} color="#ef4444" />
                <KpiBox label="کل هزینه" value={`${toPersianDigits((totalCost / 1000000).toFixed(1))}M`} color="#8b5cf6" />
                <KpiBox label="توقف (دقیقه)" value={toPersianDigits(totalDowntime)} color="#f59e0b" />
                <KpiBox label="MTBF (ساعت)" value={toPersianDigits(mtbf)} color="#22c55e" />
                <KpiBox label="MTTR (دقیقه)" value={toPersianDigits(mttr)} color="#3b82f6" />
              </div>

              {/* View toggle & export */}
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <div className="flex gap-1 p-1 bg-[var(--background-secondary)] rounded-lg border border-[var(--border)]">
                  <button className={`px-4 py-2 rounded text-sm ${viewMode === 'table' ? 'bg-[var(--gold)] text-[#0a0a0b] font-bold' : 'text-[var(--foreground-muted)]'}`} onClick={() => setViewMode('table')}>جدول</button>
                  <button className={`px-4 py-2 rounded text-sm ${viewMode === 'chart' ? 'bg-[var(--gold)] text-[#0a0a0b] font-bold' : 'text-[var(--foreground-muted)]'}`} onClick={() => setViewMode('chart')}>نمودار</button>
                </div>
                <div className="flex gap-2">
                  <button className="btn btn-secondary" onClick={handleExport}><Download size={14} /> Excel</button>
                  <button className="btn btn-secondary" onClick={handlePrint}><Printer size={14} /> چاپ / PDF</button>
                </div>
              </div>

              {/* Chart view */}
              {viewMode === 'chart' && chartData.length > 0 && (
                <div className="card mb-4">
                  <ResponsiveContainer width="100%" height={350}>
                    {reportType.includes('cost') ? (
                      <BarChart data={chartData as any[]} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                        <XAxis type="number" stroke="var(--foreground-muted)" fontSize={11} tickFormatter={v => `${Math.round(Number(v) / 1000000)}M`} />
                        <YAxis type="category" dataKey="name" stroke="var(--foreground-muted)" fontSize={11} width={140} />
                        <Tooltip contentStyle={{ background: 'var(--background-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
                        <Bar dataKey="cost" name="هزینه (ریال)" fill="#D4A555" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    ) : (
                      <BarChart data={chartData as any[]}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                        <XAxis dataKey="name" stroke="var(--foreground-muted)" fontSize={11} />
                        <YAxis stroke="var(--foreground-muted)" fontSize={11} />
                        <Tooltip contentStyle={{ background: 'var(--background-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="pm" name="PM" fill="#D4A555" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="cm" name="CM" fill="#ef4444" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                </div>
              )}

              {/* Table view */}
              {viewMode === 'table' && (
                <div className="card">
                  <div className="table-container">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>شماره</th>
                          <th>عنوان</th>
                          <th>تجهیز</th>
                          <th>نوع</th>
                          <th>وضعیت</th>
                          <th>تاریخ</th>
                          <th>هزینه</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredWOs.slice(0, 100).map((w, idx) => {
                          const eq = equipment.find(e => e.id === w.equipmentId);
                          return (
                            <tr key={w.id}>
                              <td>{toPersianDigits(idx + 1)}</td>
                              <td className="font-mono text-xs">{w.woNumber}</td>
                              <td className="max-w-[250px] truncate">{w.title}</td>
                              <td className="text-sm">{eq?.name || '-'}</td>
                              <td><span className={`badge ${w.type === 'preventive' ? 'badge-gold' : w.type === 'emergency' ? 'badge-danger' : 'badge-info'}`}>{w.type === 'preventive' ? 'PM' : w.type === 'corrective' ? 'CM' : 'اضطراری'}</span></td>
                              <td><span className={`badge ${w.status === 'completed' ? 'badge-success' : w.status === 'in_progress' ? 'badge-warning' : 'badge-info'}`}>{w.status === 'completed' ? 'تکمیل' : w.status === 'in_progress' ? 'انجام' : 'باز'}</span></td>
                              <td className="text-sm">{w.scheduledDate ? formatJalali(w.scheduledDate) : '-'}</td>
                              <td className="text-sm">{w.totalCost ? toPersianDigits(w.totalCost.toLocaleString()) : '-'}</td>
                            </tr>
                          );
                        })}
                        {filteredWOs.length === 0 && <tr><td colSpan={8} className="text-center py-6 text-[var(--foreground-muted)]">رکوردی یافت نشد.</td></tr>}
                      </tbody>
                    </table>
                  </div>
                  <div className="mt-3 text-xs text-[var(--foreground-muted)]">نمایش {toPersianDigits(Math.min(filteredWOs.length, 100))} از {toPersianDigits(filteredWOs.length)} رکورد</div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiBox({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="p-3 rounded-lg text-center" style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
      <div className="text-xl font-bold" style={{ color }}>{value}</div>
      <div className="text-[10px] text-[var(--foreground-muted)] mt-1">{label}</div>
    </div>
  );
}
