'use client';
import React, { useState, useMemo, useEffect } from 'react';
import { useToolCustodyStore, useTechnicalPersonnelStore, useEquipmentStore, useWOStore, useNotificationStore } from '@/lib/store';
import { useUIStore } from '@/lib/store';
import type { Tool, ToolCustody } from '@/lib/store';
import { Plus, Edit2, Trash2, Search, X, Check, Download, Printer, Eye, Package, Users, ArrowRightLeft, AlertTriangle, Clock, QrCode, Wrench, Calendar, Shield, Sparkles } from 'lucide-react';
import { toPersianDigits, formatJalali, generateId, exportToExcel, printContent } from '@/lib/utils';
import { QRCodeSVG } from 'qrcode.react';
import JalaliDateTimePicker from './JalaliDateTimePicker';

type Tab = 'dashboard' | 'tools' | 'custodies' | 'overdue';

const TOOL_CATEGORIES = ['ابزار دستی', 'ابزار برقی', 'ابزار بادی', 'ابزار اندازه‌گیری', 'ابزار جوشکاری', 'ابزار برشکاری', 'ابزار هیدرولیکی', 'ابزار ایمنی', 'تجهیزات بالابری', 'سایر'];
const TOOL_STATUSES: Record<string, { label: string; class: string }> = {
  new: { label: 'نو', class: 'badge-info' },
  good: { label: 'سالم', class: 'badge-success' },
  needs_repair: { label: 'نیازمند تعمیر', class: 'badge-warning' },
  scrapped: { label: 'اسقاطی', class: 'badge-neutral' },
  lost: { label: 'مفقود', class: 'badge-danger' },
};

// Sample tools
const INITIAL_TOOLS: Tool[] = [
  { id: 1, toolCode: 'TL-001', name: 'دریل شارژی', category: 'ابزار برقی', brand: 'Bosch', model: 'GSR 18V', status: 'good', storageLocation: 'انبار ابزار - قفسه A1', purchasePrice: 15000000, createdAt: new Date().toISOString() },
  { id: 2, toolCode: 'TL-002', name: 'فرز زاویه‌ای', category: 'ابزار برقی', brand: 'Makita', model: 'GA5030', status: 'good', storageLocation: 'انبار ابزار - قفسه A2', purchasePrice: 8500000, createdAt: new Date().toISOString() },
  { id: 3, toolCode: 'TL-003', name: 'جعبه آچار بکس', category: 'ابزار دستی', brand: 'Force', model: '150 پارچه', status: 'good', storageLocation: 'انبار ابزار - قفسه B1', purchasePrice: 12000000, createdAt: new Date().toISOString() },
  { id: 4, toolCode: 'TL-004', name: 'مولتی‌متر دیجیتال', category: 'ابزار اندازه‌گیری', brand: 'Fluke', model: '87V', status: 'good', storageLocation: 'انبار ابزار - قفسه C1', purchasePrice: 25000000, calibrationRequired: true, createdAt: new Date().toISOString() },
  { id: 5, toolCode: 'TL-005', name: 'دستگاه جوش اینورتر', category: 'ابزار جوشکاری', brand: 'Pars', model: 'INV-250', status: 'good', storageLocation: 'انبار ابزار - قفسه D1', purchasePrice: 18000000, createdAt: new Date().toISOString() },
  { id: 6, toolCode: 'TL-006', name: 'آچار تورک', category: 'ابزار دستی', brand: 'Tohnichi', model: 'QL200N4', status: 'good', storageLocation: 'انبار ابزار - قفسه B2', purchasePrice: 9500000, calibrationRequired: true, createdAt: new Date().toISOString() },
  { id: 7, toolCode: 'TL-007', name: 'پمپ گریس بادی', category: 'ابزار بادی', brand: 'Lincoln', model: 'PowerLuber', status: 'good', storageLocation: 'انبار ابزار - قفسه E1', purchasePrice: 6000000, createdAt: new Date().toISOString() },
  { id: 8, toolCode: 'TL-008', name: 'حرارت‌سنج لیزری', category: 'ابزار اندازه‌گیری', brand: 'Flir', model: 'TG165', status: 'good', storageLocation: 'انبار ابزار - قفسه C2', purchasePrice: 14000000, calibrationRequired: true, createdAt: new Date().toISOString() },
];

export default function ToolCustodyPage() {
  const { tools, custodies, setTools, addTool, updateTool, deleteTool, addCustody, updateCustody } = useToolCustodyStore();
  const { technicalPersonnel } = useTechnicalPersonnelStore();
  const { equipment } = useEquipmentStore();
  const { workOrders } = useWOStore();
  const { showNotification } = useUIStore();
  const { addNotification } = useNotificationStore();

  const [tab, setTab] = useState<Tab>('dashboard');
  const [search, setSearch] = useState('');
  const [showToolModal, setShowToolModal] = useState(false);
  const [showCustodyModal, setShowCustodyModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState<number | null>(null);
  const [showQR, setShowQR] = useState<Tool | null>(null);
  const [editTool, setEditTool] = useState<Tool | null>(null);

  useEffect(() => { if (tools.length === 0) setTools(INITIAL_TOOLS); }, []);

  const emptyTool = (): Tool => ({ id: Date.now(), toolCode: generateId('TL'), name: '', category: 'ابزار دستی', status: 'new', createdAt: new Date().toISOString() });
  const [toolForm, setToolForm] = useState<Tool>(emptyTool());

  const emptyCustody = (): ToolCustody => ({ id: Date.now(), toolId: 0, documentNumber: generateId('TC'), checkoutDate: new Date().toISOString().split('T')[0], personnelId: 0, personnelName: '', quantity: 1, conditionAtCheckout: 'سالم', isReturned: false, createdAt: new Date().toISOString() });
  const [custodyForm, setCustodyForm] = useState<ToolCustody>(emptyCustody());
  const [returnCondition, setReturnCondition] = useState('سالم');
  const [returnNotes, setReturnNotes] = useState('');

  // Stats
  const inWarehouse = tools.filter(t => !custodies.some(c => c.toolId === t.id && !c.isReturned)).length;
  const inUse = custodies.filter(c => !c.isReturned).length;
  const overdue = custodies.filter(c => !c.isReturned && c.expectedReturnDate && c.expectedReturnDate < new Date().toISOString().split('T')[0]).length;
  const needsRepair = tools.filter(t => t.status === 'needs_repair').length;
  const lost = tools.filter(t => t.status === 'lost').length;
  const needsCalibration = tools.filter(t => t.calibrationRequired && t.nextCalibration && t.nextCalibration < new Date().toISOString().split('T')[0]).length;

  const filteredTools = tools.filter(t => !search || t.name.includes(search) || t.toolCode.includes(search) || (t.brand || '').includes(search) || (t.category || '').includes(search));
  const activeCustodies = custodies.filter(c => !c.isReturned);
  const overdueCustodies = custodies.filter(c => !c.isReturned && c.expectedReturnDate && c.expectedReturnDate < new Date().toISOString().split('T')[0]);

  const saveTool = () => {
    if (!toolForm.name.trim()) { showNotification('error', 'نام ابزار الزامی است.'); return; }
    if (editTool) { updateTool(editTool.id, toolForm); showNotification('success', 'ابزار به‌روز شد.'); }
    else { addTool(toolForm); showNotification('success', 'ابزار جدید ثبت شد.'); }
    setShowToolModal(false);
  };

  const checkout = () => {
    if (!custodyForm.toolId || !custodyForm.personnelName) { showNotification('error', 'ابزار و شخص الزامی است.'); return; }
    const existing = custodies.find(c => c.toolId === custodyForm.toolId && !c.isReturned);
    if (existing) { showNotification('error', 'این ابزار قبلاً تحویل داده شده و هنوز برگشت نخورده.'); return; }
    addCustody(custodyForm);
    showNotification('success', `ابزار به ${custodyForm.personnelName} تحویل داده شد.`);
    setShowCustodyModal(false);
  };

  const returnTool = (custodyId: number) => {
    updateCustody(custodyId, { isReturned: true, returnDate: new Date().toISOString().split('T')[0], returnTime: new Date().toTimeString().slice(0, 5), conditionAtReturn: returnCondition, returnNotes });
    const c = custodies.find(cc => cc.id === custodyId);
    if (returnCondition === 'خراب' || returnCondition === 'نیازمند تعمیر') {
      if (c) updateTool(c.toolId, { status: 'needs_repair' });
    }
    showNotification('success', 'ابزار با موفقیت عودت داده شد.');
    setShowReturnModal(null);
    setReturnCondition('سالم');
    setReturnNotes('');
  };

  const sendOverdueAlert = (c: ToolCustody) => {
    const tool = tools.find(t => t.id === c.toolId);
    addNotification({ id: Date.now(), title: `⚠️ تاخیر در بازگرداندن ابزار`, message: `ابزار: ${tool?.name || '-'}\nکد: ${tool?.toolCode}\nتحویل‌گیرنده: ${c.personnelName}\nتاریخ تحویل: ${formatJalali(c.checkoutDate)}\nموعد بازگشت: ${formatJalali(c.expectedReturnDate)}`, type: 'danger', channels: { inApp: true, whatsapp: true, telegram: true, sms: true, bale: true, email: true }, channelStatus: { whatsapp: 'sent', telegram: 'sent', sms: 'sent' }, recipients: [c.personnelName], createdAt: new Date().toISOString() });
    showNotification('success', `هشدار تأخیر برای ${c.personnelName} ارسال شد.`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="tabs">
          <button className={`tab ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}>📊 داشبورد</button>
          <button className={`tab ${tab === 'tools' ? 'active' : ''}`} onClick={() => setTab('tools')}>🔧 ابزارها ({toPersianDigits(tools.length)})</button>
          <button className={`tab ${tab === 'custodies' ? 'active' : ''}`} onClick={() => setTab('custodies')}>📋 امانت‌ها ({toPersianDigits(inUse)})</button>
          {overdue > 0 && <button className={`tab ${tab === 'overdue' ? 'active' : ''}`} onClick={() => setTab('overdue')}>⚠️ معوق ({toPersianDigits(overdue)})</button>}
        </div>
        <div className="flex gap-2">
          <button className="btn btn-secondary" onClick={() => exportToExcel(tools, 'tools-list')}><Download size={14} /> خروجی</button>
          <button className="btn btn-primary" onClick={() => { setEditTool(null); setToolForm(emptyTool()); setShowToolModal(true); }}><Plus size={16} /> ابزار جدید</button>
          <button className="btn btn-success" onClick={() => { setCustodyForm(emptyCustody()); setShowCustodyModal(true); }}><ArrowRightLeft size={16} /> تحویل ابزار</button>
        </div>
      </div>

      {/* Dashboard */}
      {tab === 'dashboard' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatCard label="کل ابزارها" value={tools.length} color="#D4A555" icon="🔧" />
            <StatCard label="در انبار" value={inWarehouse} color="#22c55e" icon="📦" />
            <StatCard label="در حال استفاده" value={inUse} color="#3b82f6" icon="👷" />
            <StatCard label="معوق بازگشت" value={overdue} color="#ef4444" icon="⏰" />
            <StatCard label="نیازمند تعمیر" value={needsRepair} color="#f59e0b" icon="🛠️" />
            <StatCard label="مفقود" value={lost} color="#ef4444" icon="❌" />
          </div>

          {/* Active custodies */}
          {activeCustodies.length > 0 && (
            <div className="card">
              <h3 className="font-bold mb-3 flex items-center gap-2"><Users size={18} className="text-[var(--gold)]" /> ابزارهای در اختیار پرسنل</h3>
              <div className="space-y-2">
                {activeCustodies.map(c => {
                  const tool = tools.find(t => t.id === c.toolId);
                  const isOverdue = c.expectedReturnDate && c.expectedReturnDate < new Date().toISOString().split('T')[0];
                  return (
                    <div key={c.id} className={`flex items-center gap-3 p-3 rounded-lg ${isOverdue ? 'bg-[rgba(239,68,68,0.1)] border border-[var(--danger)]/30' : 'bg-[var(--background-secondary)]'}`}>
                      <div className="w-10 h-10 rounded-lg bg-[var(--background-elevated)] flex items-center justify-center">🔧</div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm">{tool?.name} <span className="font-mono text-xs text-[var(--foreground-muted)]">({tool?.toolCode})</span></div>
                        <div className="text-xs text-[var(--foreground-muted)]">👤 {c.personnelName} • 📅 {formatJalali(c.checkoutDate)}{c.expectedReturnDate && ` • موعد: ${formatJalali(c.expectedReturnDate)}`}</div>
                      </div>
                      {isOverdue && <span className="badge badge-danger">معوق</span>}
                      <button className="btn btn-success !text-xs !py-1" onClick={() => { setShowReturnModal(c.id); setReturnCondition('سالم'); }}>عودت</button>
                      {isOverdue && <button className="btn btn-danger !text-xs !py-1" onClick={() => sendOverdueAlert(c)}>ارسال هشدار</button>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tools List */}
      {tab === 'tools' && (
        <div className="card">
          <div className="flex items-center gap-3 mb-4">
            <div className="relative flex-1 max-w-md">
              <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--foreground-muted)]" />
              <input className="input !pr-10" placeholder="جستجو ابزار..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredTools.map(t => {
              const custody = custodies.find(c => c.toolId === t.id && !c.isReturned);
              return (
                <div key={t.id} className="card !p-4 hover:border-[var(--gold)] transition-all">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <div className="font-bold">{t.name}</div>
                      <div className="text-xs font-mono text-[var(--foreground-muted)]">{t.toolCode}</div>
                    </div>
                    <span className={`badge ${TOOL_STATUSES[t.status]?.class}`}>{TOOL_STATUSES[t.status]?.label}</span>
                  </div>
                  <div className="space-y-1 text-xs text-[var(--foreground-secondary)] mb-3">
                    {t.brand && <div>برند: {t.brand} {t.model && `- ${t.model}`}</div>}
                    <div>دسته: {t.category}</div>
                    {t.storageLocation && <div>📍 {t.storageLocation}</div>}
                    {t.purchasePrice && <div>💰 {toPersianDigits(t.purchasePrice.toLocaleString())} ریال</div>}
                  </div>
                  {custody ? (
                    <div className="p-2 bg-[rgba(59,130,246,0.1)] border border-[var(--info)]/30 rounded text-xs">👤 نزد: {custody.personnelName}</div>
                  ) : (
                    <div className="p-2 bg-[rgba(34,197,94,0.1)] border border-[var(--success)]/30 rounded text-xs">📦 در انبار</div>
                  )}
                  <div className="flex gap-1 mt-3">
                    <button className="btn btn-ghost !p-1 !text-xs" onClick={() => setShowQR(t)}><QrCode size={12} /></button>
                    <button className="btn btn-ghost !p-1 !text-xs" onClick={() => { setEditTool(t); setToolForm(t); setShowToolModal(true); }}><Edit2 size={12} /></button>
                    {!custody && <button className="btn btn-ghost !p-1 !text-xs text-[var(--success)]" onClick={() => { setCustodyForm({ ...emptyCustody(), toolId: t.id }); setShowCustodyModal(true); }}>تحویل</button>}
                    <button className="btn btn-ghost !p-1 !text-xs text-[var(--danger)]" onClick={() => { if (confirm('حذف؟')) deleteTool(t.id); }}><Trash2 size={12} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Custodies */}
      {tab === 'custodies' && (
        <div className="card">
          <div className="table-container">
            <table className="table">
              <thead><tr><th>#</th><th>سند</th><th>ابزار</th><th>تحویل‌گیرنده</th><th>تاریخ تحویل</th><th>موعد بازگشت</th><th>وضعیت</th><th>عملیات</th></tr></thead>
              <tbody>
                {custodies.sort((a, b) => (a.isReturned ? 1 : 0) - (b.isReturned ? 1 : 0)).map((c, idx) => {
                  const tool = tools.find(t => t.id === c.toolId);
                  return (
                    <tr key={c.id}>
                      <td>{toPersianDigits(idx + 1)}</td>
                      <td className="font-mono text-xs">{c.documentNumber}</td>
                      <td>{tool?.name} ({tool?.toolCode})</td>
                      <td>{c.personnelName}</td>
                      <td>{formatJalali(c.checkoutDate)}</td>
                      <td>{c.expectedReturnDate ? formatJalali(c.expectedReturnDate) : '-'}</td>
                      <td>{c.isReturned ? <span className="badge badge-success">عودت شده</span> : <span className="badge badge-warning">امانت</span>}</td>
                      <td>{!c.isReturned && <button className="btn btn-success !text-xs !py-1" onClick={() => setShowReturnModal(c.id)}>عودت</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Overdue */}
      {tab === 'overdue' && (
        <div className="card">
          <h3 className="font-bold mb-4 flex items-center gap-2 text-[var(--danger)]"><AlertTriangle size={18} /> ابزارهای معوق بازگشت</h3>
          {overdueCustodies.length === 0 ? <p className="text-center py-8 text-[var(--foreground-muted)]">ابزار معوقی وجود ندارد.</p> : (
            <div className="space-y-2">
              {overdueCustodies.map(c => {
                const tool = tools.find(t => t.id === c.toolId);
                return (
                  <div key={c.id} className="p-3 rounded-lg bg-[rgba(239,68,68,0.08)] border border-[var(--danger)]/20 flex items-center gap-3">
                    <AlertTriangle size={20} className="text-[var(--danger)] shrink-0" />
                    <div className="flex-1"><div className="font-bold">{tool?.name} ({tool?.toolCode})</div><div className="text-xs text-[var(--foreground-muted)]">👤 {c.personnelName} • موعد: {formatJalali(c.expectedReturnDate)}</div></div>
                    <button className="btn btn-danger !text-xs" onClick={() => sendOverdueAlert(c)}>📤 ارسال هشدار</button>
                    <button className="btn btn-success !text-xs" onClick={() => setShowReturnModal(c.id)}>عودت</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tool Modal */}
      {showToolModal && (
        <div className="modal-overlay" onClick={() => setShowToolModal(false)}>
          <div className="modal-content p-6 max-w-3xl max-h-[95vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4"><h3 className="font-bold">{editTool ? 'ویرایش ابزار' : 'ابزار جدید'}</h3><button className="btn btn-ghost !p-2" onClick={() => setShowToolModal(false)}><X size={18} /></button></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="label">کد ابزار</label><input className="input font-mono" value={toolForm.toolCode} onChange={e => setToolForm({ ...toolForm, toolCode: e.target.value })} /></div>
              <div><label className="label">نام ابزار *</label><input className="input" value={toolForm.name} onChange={e => setToolForm({ ...toolForm, name: e.target.value })} /></div>
              <div><label className="label">دسته‌بندی</label><select className="select" value={toolForm.category} onChange={e => setToolForm({ ...toolForm, category: e.target.value })}>{TOOL_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
              <div><label className="label">وضعیت</label><select className="select" value={toolForm.status} onChange={e => setToolForm({ ...toolForm, status: e.target.value as any })}>{Object.entries(TOOL_STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
              <div><label className="label">برند</label><input className="input" value={toolForm.brand || ''} onChange={e => setToolForm({ ...toolForm, brand: e.target.value })} /></div>
              <div><label className="label">مدل</label><input className="input" value={toolForm.model || ''} onChange={e => setToolForm({ ...toolForm, model: e.target.value })} /></div>
              <div><label className="label">شماره سریال</label><input className="input" value={toolForm.serialNumber || ''} onChange={e => setToolForm({ ...toolForm, serialNumber: e.target.value })} /></div>
              <div><label className="label">شماره اموال</label><input className="input" value={toolForm.assetNumber || ''} onChange={e => setToolForm({ ...toolForm, assetNumber: e.target.value })} /></div>
              <div><label className="label">محل نگهداری</label><input className="input" value={toolForm.storageLocation || ''} onChange={e => setToolForm({ ...toolForm, storageLocation: e.target.value })} /></div>
              <div><label className="label">قیمت خرید (ریال)</label><input type="number" className="input" value={toolForm.purchasePrice || ''} onChange={e => setToolForm({ ...toolForm, purchasePrice: Number(e.target.value) })} /></div>
              <div className="flex items-end gap-2"><label className="flex items-center gap-2"><input type="checkbox" className="checkbox" checked={toolForm.calibrationRequired || false} onChange={e => setToolForm({ ...toolForm, calibrationRequired: e.target.checked })} /> نیاز به کالیبراسیون</label></div>
              <div className="md:col-span-2"><label className="label">توضیحات</label><textarea className="textarea" rows={2} value={toolForm.notes || ''} onChange={e => setToolForm({ ...toolForm, notes: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 mt-4"><button className="btn btn-secondary" onClick={() => setShowToolModal(false)}>انصراف</button><button className="btn btn-primary" onClick={saveTool}><Check size={16} /> ذخیره</button></div>
          </div>
        </div>
      )}

      {/* Custody Modal */}
      {showCustodyModal && (
        <div className="modal-overlay" onClick={() => setShowCustodyModal(false)}>
          <div className="modal-content p-6 max-w-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4"><h3 className="font-bold">تحویل ابزار به پرسنل</h3><button className="btn btn-ghost !p-2" onClick={() => setShowCustodyModal(false)}><X size={18} /></button></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="label">ابزار *</label><select className="select" value={custodyForm.toolId} onChange={e => setCustodyForm({ ...custodyForm, toolId: Number(e.target.value) })}><option value={0}>-- انتخاب --</option>{tools.filter(t => !custodies.some(c => c.toolId === t.id && !c.isReturned)).map(t => <option key={t.id} value={t.id}>{t.name} ({t.toolCode})</option>)}</select></div>
              <div><label className="label">تحویل‌گیرنده *</label><select className="select" value={custodyForm.personnelName} onChange={e => { const tp = technicalPersonnel.find(p => `${p.firstName} ${p.lastName}` === e.target.value); setCustodyForm({ ...custodyForm, personnelName: e.target.value, personnelId: tp?.id || 0 }); }}><option value="">-- انتخاب --</option>{technicalPersonnel.map(p => <option key={p.id} value={`${p.firstName} ${p.lastName}`}>{p.firstName} {p.lastName} ({p.codeNET})</option>)}</select></div>
              <div><label className="label">تاریخ تحویل</label><JalaliDateTimePicker value={custodyForm.checkoutDate} onChange={iso => setCustodyForm({ ...custodyForm, checkoutDate: iso.split('T')[0] })} showTime={false} /></div>
              <div><label className="label">موعد بازگشت</label><JalaliDateTimePicker value={custodyForm.expectedReturnDate || ''} onChange={iso => setCustodyForm({ ...custodyForm, expectedReturnDate: iso.split('T')[0] })} showTime={false} /></div>
              <div><label className="label">تعداد</label><input type="number" className="input" value={custodyForm.quantity} onChange={e => setCustodyForm({ ...custodyForm, quantity: Number(e.target.value) })} min={1} /></div>
              <div><label className="label">دستور کار مرتبط</label><select className="select" value={custodyForm.workOrderId || ''} onChange={e => setCustodyForm({ ...custodyForm, workOrderId: e.target.value ? Number(e.target.value) : undefined })}><option value="">-- بدون --</option>{workOrders.slice(-20).map(w => <option key={w.id} value={w.id}>{w.woNumber} - {w.title.slice(0, 30)}</option>)}</select></div>
              <div className="md:col-span-2"><label className="label">توضیحات</label><textarea className="textarea" rows={2} value={custodyForm.checkoutNotes || ''} onChange={e => setCustodyForm({ ...custodyForm, checkoutNotes: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 mt-4"><button className="btn btn-secondary" onClick={() => setShowCustodyModal(false)}>انصراف</button><button className="btn btn-primary" onClick={checkout}><Check size={16} /> تحویل</button></div>
          </div>
        </div>
      )}

      {/* Return Modal */}
      {showReturnModal !== null && (
        <div className="modal-overlay" onClick={() => setShowReturnModal(null)}>
          <div className="modal-content p-6 max-w-md" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold mb-4">عودت ابزار</h3>
            <div className="space-y-3">
              <div><label className="label">وضعیت ابزار هنگام بازگشت</label><select className="select" value={returnCondition} onChange={e => setReturnCondition(e.target.value)}><option value="سالم">سالم</option><option value="نیازمند تعمیر">نیازمند تعمیر</option><option value="خراب">خراب</option><option value="ناقص">ناقص (قطعه کم)</option></select></div>
              <div><label className="label">توضیحات</label><textarea className="textarea" rows={2} value={returnNotes} onChange={e => setReturnNotes(e.target.value)} /></div>
            </div>
            <div className="flex justify-end gap-2 mt-4"><button className="btn btn-secondary" onClick={() => setShowReturnModal(null)}>انصراف</button><button className="btn btn-primary" onClick={() => returnTool(showReturnModal)}><Check size={16} /> ثبت عودت</button></div>
          </div>
        </div>
      )}

      {/* QR Modal */}
      {showQR && (
        <div className="modal-overlay" onClick={() => setShowQR(null)}>
          <div className="modal-content p-6 max-w-sm text-center" onClick={e => e.stopPropagation()}>
            <h3 className="font-bold mb-4">QR Code ابزار</h3>
            <div className="bg-white p-4 rounded-lg inline-block mb-3"><QRCodeSVG value={`TOOL:${showQR.toolCode}:${showQR.name}`} size={200} level="H" /></div>
            <div className="font-bold">{showQR.name}</div>
            <div className="text-sm font-mono text-[var(--foreground-muted)]">{showQR.toolCode}</div>
            <button className="btn btn-secondary mt-4" onClick={() => setShowQR(null)}>بستن</button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, color, icon }: { label: string; value: number; color: string; icon: string }) {
  return (
    <div className="stat-card">
      <div className="text-2xl mb-1">{icon}</div>
      <div className="text-2xl font-bold" style={{ color }}>{toPersianDigits(value)}</div>
      <div className="text-xs text-[var(--foreground-muted)] mt-1">{label}</div>
    </div>
  );
}
