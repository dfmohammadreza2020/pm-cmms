'use client';
import React, { useState, useMemo } from 'react';
import { useProjectStore, useEquipmentStore, useTechnicalPersonnelStore, useUIStore } from '@/lib/store';
import type { Project, Contractor, Contract, ProjectService } from '@/lib/store';
import { Plus, Edit2, Trash2, Search, X, Check, Download, Eye, Briefcase, Calendar, DollarSign, Users, TrendingUp, AlertTriangle, FileText, Star } from 'lucide-react';
import { toPersianDigits, formatJalali, generateId, exportToExcel } from '@/lib/utils';
import JalaliDateTimePicker from './JalaliDateTimePicker';

type Tab = 'dashboard' | 'projects' | 'contractors' | 'contracts' | 'services';

const PROJECT_TYPES = ['توسعه‌ای', 'نصب تجهیزات', 'ساخت', 'اورهال', 'بهبود و اصلاح', 'خدماتی', 'عمرانی', 'برقی', 'مکانیکی', 'ابزار دقیق', 'تاسیسات', 'فناوری اطلاعات', 'سایر'];
const SERVICE_TYPES = ['برقی', 'مکانیکی', 'تاسیسات', 'ابزار دقیق', 'جرثقیل', 'جوشکاری', 'ماشین‌کاری', 'رنگ', 'حمل‌ونقل', 'آزمایشگاهی', 'کالیبراسیون', 'سایر'];
const STATUS_MAP: Record<string, { label: string; class: string }> = {
  planning: { label: 'برنامه‌ریزی', class: 'badge-info' },
  active: { label: 'فعال', class: 'badge-warning' },
  on_hold: { label: 'متوقف', class: 'badge-neutral' },
  completed: { label: 'تکمیل', class: 'badge-success' },
  cancelled: { label: 'لغو', class: 'badge-danger' },
  draft: { label: 'پیش‌نویس', class: 'badge-neutral' },
  terminated: { label: 'فسخ', class: 'badge-danger' },
  pending: { label: 'در انتظار', class: 'badge-warning' },
  in_progress: { label: 'در حال انجام', class: 'badge-info' },
};

export default function ProjectManagementPage() {
  const store = useProjectStore();
  const { equipment } = useEquipmentStore();
  const { technicalPersonnel } = useTechnicalPersonnelStore();
  const { showNotification } = useUIStore();

  const [tab, setTab] = useState<Tab>('dashboard');
  const [search, setSearch] = useState('');
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showContractorModal, setShowContractorModal] = useState(false);
  const [showContractModal, setShowContractModal] = useState(false);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);
  const [editContractor, setEditContractor] = useState<Contractor | null>(null);

  // Forms
  const emptyProject = (): Project => ({ id: Date.now(), projectCode: generateId('PRJ'), title: '', type: 'توسعه‌ای', status: 'planning', progress: 0, priority: 'medium', riskLevel: 'medium', approvedBudget: 0, actualCost: 0, createdAt: new Date().toISOString() });
  const [projectForm, setProjectForm] = useState<Project>(emptyProject());

  const emptyContractor = (): Contractor => ({ id: Date.now(), code: generateId('CTR'), companyName: '', specialty: '', rating: 3, isActive: true, createdAt: new Date().toISOString() });
  const [contractorForm, setContractorForm] = useState<Contractor>(emptyContractor());

  const emptyContract = (): Contract => ({ id: Date.now(), contractNumber: generateId('CNT'), title: '', type: 'خدماتی', contractorId: 0, amount: 0, startDate: '', endDate: '', status: 'draft', createdAt: new Date().toISOString() });
  const [contractForm, setContractForm] = useState<Contract>(emptyContract());

  const emptyService = (): ProjectService => ({ id: Date.now(), projectId: 0, description: '', serviceType: 'مکانیکی', cost: 0, status: 'pending', createdAt: new Date().toISOString() });
  const [serviceForm, setServiceForm] = useState<ProjectService>(emptyService());

  // Stats
  const activeProjects = store.projects.filter(p => p.status === 'active').length;
  const completedProjects = store.projects.filter(p => p.status === 'completed').length;
  const totalBudget = store.projects.reduce((s, p) => s + p.approvedBudget, 0);
  const totalCost = store.projects.reduce((s, p) => s + p.actualCost, 0);
  const activeContracts = store.contracts.filter(c => c.status === 'active').length;
  const overdueProjects = store.projects.filter(p => p.status === 'active' && p.plannedEndDate && p.plannedEndDate < new Date().toISOString().split('T')[0]).length;

  const saveProject = () => {
    if (!projectForm.title.trim()) { showNotification('error', 'عنوان پروژه الزامی است.'); return; }
    if (editProject) { store.updateProject(editProject.id, projectForm); showNotification('success', 'پروژه به‌روز شد.'); }
    else { store.addProject(projectForm); showNotification('success', 'پروژه جدید ثبت شد.'); }
    setShowProjectModal(false);
  };

  const saveContractor = () => {
    if (!contractorForm.companyName.trim()) { showNotification('error', 'نام شرکت الزامی است.'); return; }
    if (editContractor) { store.updateContractor(editContractor.id, contractorForm); showNotification('success', 'پیمانکار به‌روز شد.'); }
    else { store.addContractor(contractorForm); showNotification('success', 'پیمانکار جدید ثبت شد.'); }
    setShowContractorModal(false);
  };

  const saveContract = () => {
    if (!contractForm.title.trim()) { showNotification('error', 'عنوان قرارداد الزامی است.'); return; }
    store.addContract(contractForm); showNotification('success', 'قرارداد ثبت شد.');
    setShowContractModal(false);
  };

  const saveService = () => {
    if (!serviceForm.description.trim()) { showNotification('error', 'شرح خدمت الزامی است.'); return; }
    store.addService(serviceForm); showNotification('success', 'خدمت ثبت شد.');
    setShowServiceModal(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="tabs">
          <button className={`tab ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}>📊 داشبورد</button>
          <button className={`tab ${tab === 'projects' ? 'active' : ''}`} onClick={() => setTab('projects')}>📁 پروژه‌ها ({toPersianDigits(store.projects.length)})</button>
          <button className={`tab ${tab === 'contractors' ? 'active' : ''}`} onClick={() => setTab('contractors')}>🏢 پیمانکاران ({toPersianDigits(store.contractors.length)})</button>
          <button className={`tab ${tab === 'contracts' ? 'active' : ''}`} onClick={() => setTab('contracts')}>📋 قراردادها ({toPersianDigits(store.contracts.length)})</button>
          <button className={`tab ${tab === 'services' ? 'active' : ''}`} onClick={() => setTab('services')}>🛠️ خدمات ({toPersianDigits(store.services.length)})</button>
        </div>
      </div>

      {/* Dashboard */}
      {tab === 'dashboard' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <SC label="پروژه‌های فعال" value={activeProjects} color="#3b82f6" icon="🚧" />
            <SC label="تکمیل شده" value={completedProjects} color="#22c55e" icon="✅" />
            <SC label="معوق" value={overdueProjects} color="#ef4444" icon="⏰" />
            <SC label="پیمانکاران" value={store.contractors.length} color="#8b5cf6" icon="🏢" />
            <SC label="قراردادهای فعال" value={activeContracts} color="#D4A555" icon="📋" />
            <SC label="بودجه کل" value={totalBudget > 0 ? `${(totalBudget / 1e9).toFixed(1)}B` : '۰'} color="#f59e0b" icon="💰" isText />
          </div>

          {store.projects.length > 0 && (
            <div className="card">
              <h3 className="font-bold mb-3">پروژه‌های فعال</h3>
              <div className="space-y-3">
                {store.projects.filter(p => p.status === 'active' || p.status === 'planning').map(p => {
                  const contractor = store.contractors.find(c => c.id === p.contractorId);
                  return (
                    <div key={p.id} className="p-4 bg-[var(--background-secondary)] rounded-lg">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <div className="font-bold">{p.title}</div>
                          <div className="text-xs text-[var(--foreground-muted)]">{p.projectCode} • {p.type}{contractor && ` • پیمانکار: ${contractor.companyName}`}</div>
                        </div>
                        <span className={`badge ${STATUS_MAP[p.status]?.class}`}>{STATUS_MAP[p.status]?.label}</span>
                      </div>
                      <div className="flex items-center gap-3 mb-2">
                        <div className="flex-1 h-2.5 bg-[var(--background-elevated)] rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${p.progress}%`, background: p.progress > 80 ? '#22c55e' : p.progress > 50 ? '#f59e0b' : '#3b82f6' }} />
                        </div>
                        <span className="text-sm font-bold">{toPersianDigits(p.progress)}٪</span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-[var(--foreground-muted)]">
                        {p.startDate && <span>📅 شروع: {formatJalali(p.startDate)}</span>}
                        {p.plannedEndDate && <span>🏁 پایان: {formatJalali(p.plannedEndDate)}</span>}
                        {p.approvedBudget > 0 && <span>💰 بودجه: {toPersianDigits((p.approvedBudget / 1e6).toFixed(0))}M</span>}
                        {p.actualCost > 0 && <span>💵 هزینه: {toPersianDigits((p.actualCost / 1e6).toFixed(0))}M</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {store.projects.length === 0 && (
            <div className="card text-center py-12 text-[var(--foreground-muted)]">
              <Briefcase size={48} className="mx-auto mb-3 opacity-30" />
              <p>هنوز پروژه‌ای ثبت نشده است.</p>
              <button className="btn btn-primary mt-4" onClick={() => { setEditProject(null); setProjectForm(emptyProject()); setShowProjectModal(true); }}><Plus size={16} /> پروژه جدید</button>
            </div>
          )}
        </div>
      )}

      {/* Projects */}
      {tab === 'projects' && (
        <div className="space-y-4">
          <div className="flex justify-end"><button className="btn btn-primary" onClick={() => { setEditProject(null); setProjectForm(emptyProject()); setShowProjectModal(true); }}><Plus size={16} /> پروژه جدید</button></div>
          <div className="card">
            <div className="table-container">
              <table className="table">
                <thead><tr><th>کد</th><th>عنوان</th><th>نوع</th><th>پیمانکار</th><th>پیشرفت</th><th>بودجه</th><th>وضعیت</th><th>عملیات</th></tr></thead>
                <tbody>
                  {store.projects.map(p => {
                    const ctr = store.contractors.find(c => c.id === p.contractorId);
                    return (
                      <tr key={p.id}>
                        <td className="font-mono text-xs">{p.projectCode}</td>
                        <td className="font-medium">{p.title}</td>
                        <td className="text-sm">{p.type}</td>
                        <td className="text-sm">{ctr?.companyName || '-'}</td>
                        <td><div className="flex items-center gap-2"><div className="w-16 h-2 bg-[var(--background-elevated)] rounded-full overflow-hidden"><div className="h-full rounded-full bg-[var(--gold)]" style={{ width: `${p.progress}%` }} /></div><span className="text-xs">{toPersianDigits(p.progress)}٪</span></div></td>
                        <td className="text-sm">{p.approvedBudget > 0 ? toPersianDigits((p.approvedBudget / 1e6).toFixed(0)) + 'M' : '-'}</td>
                        <td><span className={`badge ${STATUS_MAP[p.status]?.class}`}>{STATUS_MAP[p.status]?.label}</span></td>
                        <td><div className="flex gap-1"><button className="btn btn-ghost !p-1" onClick={() => { setEditProject(p); setProjectForm(p); setShowProjectModal(true); }}><Edit2 size={12} /></button><button className="btn btn-ghost !p-1 text-[var(--danger)]" onClick={() => { if (confirm('حذف؟')) store.deleteProject(p.id); }}><Trash2 size={12} /></button></div></td>
                      </tr>
                    );
                  })}
                  {store.projects.length === 0 && <tr><td colSpan={8} className="text-center py-6 text-[var(--foreground-muted)]">پروژه‌ای ثبت نشده.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Contractors */}
      {tab === 'contractors' && (
        <div className="space-y-4">
          <div className="flex justify-end"><button className="btn btn-primary" onClick={() => { setEditContractor(null); setContractorForm(emptyContractor()); setShowContractorModal(true); }}><Plus size={16} /> پیمانکار جدید</button></div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {store.contractors.map(c => (
              <div key={c.id} className="card">
                <div className="flex items-start justify-between mb-2">
                  <div><div className="font-bold">{c.companyName}</div><div className="text-xs text-[var(--foreground-muted)]">{c.code} • {c.specialty}</div></div>
                  <span className={`badge ${c.isActive ? 'badge-success' : 'badge-neutral'}`}>{c.isActive ? 'فعال' : 'غیرفعال'}</span>
                </div>
                <div className="space-y-1 text-xs text-[var(--foreground-secondary)] mb-3">
                  {c.ceo && <div>مدیرعامل: {c.ceo}</div>}
                  {c.phone && <div>📞 {c.phone}</div>}
                  {c.email && <div dir="ltr">📧 {c.email}</div>}
                </div>
                <div className="flex items-center gap-1 mb-3">{Array.from({ length: 5 }).map((_, i) => <Star key={i} size={14} className={i < c.rating ? 'fill-[var(--gold)] text-[var(--gold)]' : 'text-[var(--border-light)]'} />)}</div>
                <div className="flex gap-1">
                  <button className="btn btn-ghost !p-1 !text-xs" onClick={() => { setEditContractor(c); setContractorForm(c); setShowContractorModal(true); }}><Edit2 size={12} /> ویرایش</button>
                  <button className="btn btn-ghost !p-1 !text-xs text-[var(--danger)]" onClick={() => { if (confirm('حذف؟')) store.deleteContractor(c.id); }}><Trash2 size={12} /></button>
                </div>
              </div>
            ))}
            {store.contractors.length === 0 && <div className="col-span-full text-center py-8 text-[var(--foreground-muted)]">پیمانکاری ثبت نشده.</div>}
          </div>
        </div>
      )}

      {/* Contracts */}
      {tab === 'contracts' && (
        <div className="space-y-4">
          <div className="flex justify-end"><button className="btn btn-primary" onClick={() => { setContractForm(emptyContract()); setShowContractModal(true); }}><Plus size={16} /> قرارداد جدید</button></div>
          <div className="card">
            <div className="table-container">
              <table className="table">
                <thead><tr><th>شماره</th><th>عنوان</th><th>پیمانکار</th><th>مبلغ</th><th>شروع</th><th>پایان</th><th>وضعیت</th></tr></thead>
                <tbody>
                  {store.contracts.map(c => {
                    const ctr = store.contractors.find(cc => cc.id === c.contractorId);
                    return (
                      <tr key={c.id}>
                        <td className="font-mono text-xs">{c.contractNumber}</td>
                        <td className="font-medium">{c.title}</td>
                        <td>{ctr?.companyName || '-'}</td>
                        <td>{c.amount > 0 ? toPersianDigits(c.amount.toLocaleString()) : '-'}</td>
                        <td>{c.startDate ? formatJalali(c.startDate) : '-'}</td>
                        <td>{c.endDate ? formatJalali(c.endDate) : '-'}</td>
                        <td><span className={`badge ${STATUS_MAP[c.status]?.class}`}>{STATUS_MAP[c.status]?.label}</span></td>
                      </tr>
                    );
                  })}
                  {store.contracts.length === 0 && <tr><td colSpan={7} className="text-center py-6 text-[var(--foreground-muted)]">قراردادی ثبت نشده.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Services */}
      {tab === 'services' && (
        <div className="space-y-4">
          <div className="flex justify-end"><button className="btn btn-primary" onClick={() => { setServiceForm(emptyService()); setShowServiceModal(true); }}><Plus size={16} /> خدمت جدید</button></div>
          <div className="card">
            <div className="table-container">
              <table className="table">
                <thead><tr><th>#</th><th>شرح</th><th>نوع</th><th>پروژه</th><th>هزینه</th><th>وضعیت</th></tr></thead>
                <tbody>
                  {store.services.map((sv, idx) => {
                    const prj = store.projects.find(p => p.id === sv.projectId);
                    return (
                      <tr key={sv.id}>
                        <td>{toPersianDigits(idx + 1)}</td>
                        <td className="font-medium">{sv.description}</td>
                        <td><span className="badge badge-info">{sv.serviceType}</span></td>
                        <td>{prj?.title || '-'}</td>
                        <td>{sv.cost > 0 ? toPersianDigits(sv.cost.toLocaleString()) : '-'}</td>
                        <td><span className={`badge ${STATUS_MAP[sv.status]?.class}`}>{STATUS_MAP[sv.status]?.label}</span></td>
                      </tr>
                    );
                  })}
                  {store.services.length === 0 && <tr><td colSpan={6} className="text-center py-6 text-[var(--foreground-muted)]">خدمتی ثبت نشده.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Project Modal */}
      {showProjectModal && (
        <div className="modal-overlay" onClick={() => setShowProjectModal(false)}>
          <div className="modal-content p-6 max-w-4xl max-h-[95vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4"><h3 className="font-bold">{editProject ? 'ویرایش پروژه' : 'پروژه جدید'}</h3><button className="btn btn-ghost !p-2" onClick={() => setShowProjectModal(false)}><X size={18} /></button></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="label">کد پروژه</label><input className="input font-mono" value={projectForm.projectCode} onChange={e => setProjectForm({ ...projectForm, projectCode: e.target.value })} /></div>
              <div><label className="label">عنوان *</label><input className="input" value={projectForm.title} onChange={e => setProjectForm({ ...projectForm, title: e.target.value })} /></div>
              <div><label className="label">نوع پروژه</label><select className="select" value={projectForm.type} onChange={e => setProjectForm({ ...projectForm, type: e.target.value })}>{PROJECT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
              <div><label className="label">وضعیت</label><select className="select" value={projectForm.status} onChange={e => setProjectForm({ ...projectForm, status: e.target.value as any })}><option value="planning">برنامه‌ریزی</option><option value="active">فعال</option><option value="on_hold">متوقف</option><option value="completed">تکمیل</option><option value="cancelled">لغو</option></select></div>
              <div><label className="label">اولویت</label><select className="select" value={projectForm.priority} onChange={e => setProjectForm({ ...projectForm, priority: e.target.value as any })}><option value="low">کم</option><option value="medium">متوسط</option><option value="high">زیاد</option><option value="critical">بحرانی</option></select></div>
              <div><label className="label">سطح ریسک</label><select className="select" value={projectForm.riskLevel} onChange={e => setProjectForm({ ...projectForm, riskLevel: e.target.value as any })}><option value="low">کم</option><option value="medium">متوسط</option><option value="high">بالا</option><option value="critical">بحرانی</option></select></div>
              <div><label className="label">پیمانکار</label><select className="select" value={projectForm.contractorId || ''} onChange={e => setProjectForm({ ...projectForm, contractorId: e.target.value ? Number(e.target.value) : undefined })}><option value="">-- بدون --</option>{store.contractors.map(c => <option key={c.id} value={c.id}>{c.companyName}</option>)}</select></div>
              <div><label className="label">درصد پیشرفت</label><input type="number" className="input" value={projectForm.progress} onChange={e => setProjectForm({ ...projectForm, progress: Math.min(100, Number(e.target.value)) })} min={0} max={100} /></div>
              <div><label className="label">تاریخ شروع</label><JalaliDateTimePicker value={projectForm.startDate || ''} onChange={iso => setProjectForm({ ...projectForm, startDate: iso.split('T')[0] })} showTime={false} /></div>
              <div><label className="label">تاریخ پایان برنامه‌ای</label><JalaliDateTimePicker value={projectForm.plannedEndDate || ''} onChange={iso => setProjectForm({ ...projectForm, plannedEndDate: iso.split('T')[0] })} showTime={false} /></div>
              <div><label className="label">بودجه مصوب (ریال)</label><input type="number" className="input" value={projectForm.approvedBudget} onChange={e => setProjectForm({ ...projectForm, approvedBudget: Number(e.target.value) })} /></div>
              <div><label className="label">هزینه واقعی (ریال)</label><input type="number" className="input" value={projectForm.actualCost} onChange={e => setProjectForm({ ...projectForm, actualCost: Number(e.target.value) })} /></div>
              <div><label className="label">محل اجرا</label><input className="input" value={projectForm.location || ''} onChange={e => setProjectForm({ ...projectForm, location: e.target.value })} /></div>
              <div className="md:col-span-2"><label className="label">شرح پروژه</label><textarea className="textarea" rows={3} value={projectForm.description || ''} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 mt-4"><button className="btn btn-secondary" onClick={() => setShowProjectModal(false)}>انصراف</button><button className="btn btn-primary" onClick={saveProject}><Check size={16} /> ذخیره</button></div>
          </div>
        </div>
      )}

      {/* Contractor Modal */}
      {showContractorModal && (
        <div className="modal-overlay" onClick={() => setShowContractorModal(false)}>
          <div className="modal-content p-6 max-w-3xl max-h-[95vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4"><h3 className="font-bold">{editContractor ? 'ویرایش پیمانکار' : 'پیمانکار جدید'}</h3><button className="btn btn-ghost !p-2" onClick={() => setShowContractorModal(false)}><X size={18} /></button></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="label">کد پیمانکار</label><input className="input font-mono" value={contractorForm.code} onChange={e => setContractorForm({ ...contractorForm, code: e.target.value })} /></div>
              <div><label className="label">نام شرکت *</label><input className="input" value={contractorForm.companyName} onChange={e => setContractorForm({ ...contractorForm, companyName: e.target.value })} /></div>
              <div><label className="label">مدیرعامل</label><input className="input" value={contractorForm.ceo || ''} onChange={e => setContractorForm({ ...contractorForm, ceo: e.target.value })} /></div>
              <div><label className="label">نماینده</label><input className="input" value={contractorForm.representative || ''} onChange={e => setContractorForm({ ...contractorForm, representative: e.target.value })} /></div>
              <div><label className="label">زمینه تخصص</label><input className="input" value={contractorForm.specialty} onChange={e => setContractorForm({ ...contractorForm, specialty: e.target.value })} /></div>
              <div><label className="label">شماره ثبت</label><input className="input" value={contractorForm.registrationNumber || ''} onChange={e => setContractorForm({ ...contractorForm, registrationNumber: e.target.value })} /></div>
              <div><label className="label">شناسه ملی</label><input className="input" value={contractorForm.nationalId || ''} onChange={e => setContractorForm({ ...contractorForm, nationalId: e.target.value })} /></div>
              <div><label className="label">کد اقتصادی</label><input className="input" value={contractorForm.economicCode || ''} onChange={e => setContractorForm({ ...contractorForm, economicCode: e.target.value })} /></div>
              <div><label className="label">تلفن</label><input className="input" value={contractorForm.phone || ''} onChange={e => setContractorForm({ ...contractorForm, phone: e.target.value })} /></div>
              <div><label className="label">ایمیل</label><input className="input" value={contractorForm.email || ''} onChange={e => setContractorForm({ ...contractorForm, email: e.target.value })} /></div>
              <div className="md:col-span-2"><label className="label">آدرس</label><input className="input" value={contractorForm.address || ''} onChange={e => setContractorForm({ ...contractorForm, address: e.target.value })} /></div>
              <div><label className="label">امتیاز (۱-۵)</label><input type="number" className="input" value={contractorForm.rating} onChange={e => setContractorForm({ ...contractorForm, rating: Math.min(5, Number(e.target.value)) })} min={1} max={5} /></div>
              <div className="flex items-end"><label className="flex items-center gap-2"><input type="checkbox" className="checkbox" checked={contractorForm.isActive} onChange={e => setContractorForm({ ...contractorForm, isActive: e.target.checked })} /> فعال</label></div>
            </div>
            <div className="flex justify-end gap-2 mt-4"><button className="btn btn-secondary" onClick={() => setShowContractorModal(false)}>انصراف</button><button className="btn btn-primary" onClick={saveContractor}><Check size={16} /> ذخیره</button></div>
          </div>
        </div>
      )}

      {/* Contract Modal */}
      {showContractModal && (
        <div className="modal-overlay" onClick={() => setShowContractModal(false)}>
          <div className="modal-content p-6 max-w-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4"><h3 className="font-bold">قرارداد جدید</h3><button className="btn btn-ghost !p-2" onClick={() => setShowContractModal(false)}><X size={18} /></button></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div><label className="label">شماره قرارداد</label><input className="input font-mono" value={contractForm.contractNumber} onChange={e => setContractForm({ ...contractForm, contractNumber: e.target.value })} /></div>
              <div><label className="label">عنوان *</label><input className="input" value={contractForm.title} onChange={e => setContractForm({ ...contractForm, title: e.target.value })} /></div>
              <div><label className="label">پیمانکار</label><select className="select" value={contractForm.contractorId} onChange={e => setContractForm({ ...contractForm, contractorId: Number(e.target.value) })}><option value={0}>-- انتخاب --</option>{store.contractors.map(c => <option key={c.id} value={c.id}>{c.companyName}</option>)}</select></div>
              <div><label className="label">پروژه</label><select className="select" value={contractForm.projectId || ''} onChange={e => setContractForm({ ...contractForm, projectId: e.target.value ? Number(e.target.value) : undefined })}><option value="">-- بدون --</option>{store.projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
              <div><label className="label">مبلغ (ریال)</label><input type="number" className="input" value={contractForm.amount} onChange={e => setContractForm({ ...contractForm, amount: Number(e.target.value) })} /></div>
              <div><label className="label">وضعیت</label><select className="select" value={contractForm.status} onChange={e => setContractForm({ ...contractForm, status: e.target.value as any })}><option value="draft">پیش‌نویس</option><option value="active">فعال</option><option value="completed">تکمیل</option><option value="terminated">فسخ</option></select></div>
              <div><label className="label">تاریخ شروع</label><JalaliDateTimePicker value={contractForm.startDate} onChange={iso => setContractForm({ ...contractForm, startDate: iso.split('T')[0] })} showTime={false} /></div>
              <div><label className="label">تاریخ پایان</label><JalaliDateTimePicker value={contractForm.endDate} onChange={iso => setContractForm({ ...contractForm, endDate: iso.split('T')[0] })} showTime={false} /></div>
            </div>
            <div className="flex justify-end gap-2 mt-4"><button className="btn btn-secondary" onClick={() => setShowContractModal(false)}>انصراف</button><button className="btn btn-primary" onClick={saveContract}><Check size={16} /> ذخیره</button></div>
          </div>
        </div>
      )}

      {/* Service Modal */}
      {showServiceModal && (
        <div className="modal-overlay" onClick={() => setShowServiceModal(false)}>
          <div className="modal-content p-6 max-w-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4"><h3 className="font-bold">ثبت خدمت</h3><button className="btn btn-ghost !p-2" onClick={() => setShowServiceModal(false)}><X size={18} /></button></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2"><label className="label">شرح خدمت *</label><input className="input" value={serviceForm.description} onChange={e => setServiceForm({ ...serviceForm, description: e.target.value })} /></div>
              <div><label className="label">نوع خدمت</label><select className="select" value={serviceForm.serviceType} onChange={e => setServiceForm({ ...serviceForm, serviceType: e.target.value })}>{SERVICE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select></div>
              <div><label className="label">پروژه</label><select className="select" value={serviceForm.projectId} onChange={e => setServiceForm({ ...serviceForm, projectId: Number(e.target.value) })}><option value={0}>-- انتخاب --</option>{store.projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div>
              <div><label className="label">پیمانکار</label><select className="select" value={serviceForm.contractorId || ''} onChange={e => setServiceForm({ ...serviceForm, contractorId: e.target.value ? Number(e.target.value) : undefined })}><option value="">-- بدون --</option>{store.contractors.map(c => <option key={c.id} value={c.id}>{c.companyName}</option>)}</select></div>
              <div><label className="label">هزینه (ریال)</label><input type="number" className="input" value={serviceForm.cost} onChange={e => setServiceForm({ ...serviceForm, cost: Number(e.target.value) })} /></div>
              <div><label className="label">وضعیت</label><select className="select" value={serviceForm.status} onChange={e => setServiceForm({ ...serviceForm, status: e.target.value as any })}><option value="pending">در انتظار</option><option value="in_progress">در حال انجام</option><option value="completed">تکمیل</option></select></div>
            </div>
            <div className="flex justify-end gap-2 mt-4"><button className="btn btn-secondary" onClick={() => setShowServiceModal(false)}>انصراف</button><button className="btn btn-primary" onClick={saveService}><Check size={16} /> ذخیره</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function SC({ label, value, color, icon, isText }: { label: string; value: any; color: string; icon: string; isText?: boolean }) {
  return (
    <div className="stat-card">
      <div className="text-2xl mb-1">{icon}</div>
      <div className="text-2xl font-bold" style={{ color }}>{isText ? value : toPersianDigits(value)}</div>
      <div className="text-xs text-[var(--foreground-muted)] mt-1">{label}</div>
    </div>
  );
}
