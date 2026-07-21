import { MEMORY_FOAM_FACTORY_EQUIPMENT, LAB_EQUIPMENT } from './utils';

// Equipment categories (دسته‌بندی تجهیزات)
export const EQUIPMENT_CATEGORIES = [
  { id: 'production', label: 'ماشین‌آلات تولید', icon: '🏭', color: '#D4A555' },
  { id: 'transport', label: 'ترابری', icon: '🚛', color: '#3b82f6' },
  { id: 'measuring', label: 'اندازه‌گیری', icon: '📏', color: '#8b5cf6' },
  { id: 'micro_tools', label: 'ریزابزار', icon: '🔬', color: '#06b6d4' },
  { id: 'construction', label: 'عمرانی', icon: '🏗️', color: '#f97316' },
  { id: 'safety', label: 'ایمنی و پشتیبانی', icon: '🛡️', color: '#22c55e' },
  { id: 'plants', label: 'گیاهان', icon: '🌿', color: '#10b981' },
];

// Determine equipment category based on name/type
export function getEquipmentCategory(name: string, feCode?: string): string {
  const n = (name || '').toLowerCase();
  // ترابری
  if (n.includes('لیفتراک') || n.includes('بالابر') || n.includes('کانوایر') || n.includes('نوار نقاله') || n.includes('کلاوم')) return 'transport';
  // اندازه‌گیری
  if (n.includes('تست') || n.includes('ترازو') || n.includes('کولیس') || n.includes('دماسنج') || n.includes('ترمومتر') || n.includes('عبور هوا') || n.includes('ارتجاعی') || n.includes('آون') || n.includes('هات پلیت') || n.includes('شوف بالن') || (feCode || '').startsWith('SC-')) return 'measuring';
  // ایمنی و پشتیبانی
  if (n.includes('کولر') || n.includes('چیلر') || n.includes('دیگ') || n.includes('کمپرسور') || n.includes('ژنراتور') || n.includes('درب')) return 'safety';
  // عمرانی
  if (n.includes('عمرانی') || n.includes('ساختمان')) return 'construction';
  // ریزابزار
  if (n.includes('پرینتر') || n.includes('جت')) return 'micro_tools';
  // گیاهان
  if (n.includes('گیاه') || n.includes('فضای سبز')) return 'plants';
  // ماشین‌آلات تولید (default)
  return 'production';
}

// Determine which Baspar factory based on equipment code prefix
export function getBasparFactory(code: string | undefined): number {
  if (!code) return 1;
  const c = code.toUpperCase();
  if (c.startsWith('B1') || c.startsWith('FE-0')) return 1;
  if (c.startsWith('B2')) return 2;
  if (c.startsWith('B3')) return 3;
  if (c.startsWith('B4')) return 4;
  if (c.startsWith('B5')) return 5;
  if (c.startsWith('B6')) return 6;
  return 1;
}

// Build initial equipment tree
export function buildInitialEquipmentTree() {
  const equipment: any[] = [];
  let idCounter = 1;

  // Root: شرکت دانش‌بنیان بسپار فوم غرب
  const rootId = idCounter++;
  equipment.push({
    id: rootId,
    name: 'شرکت دانش‌بنیان بسپار فوم غرب',
    nodeType: 'company',
    parentId: null,
    level: 0,
    isLeaf: false,
    status: 'active',
    hasPM: true,
    location: 'شهرک صنعتی',
  });

  // 6 Baspar factories under company
  const basparIds: Record<number, number> = {};
  const basparNames: Record<number, string> = {
    1: 'بسپار ۱ (کارخانه فوم)',
    2: 'بسپار ۲',
    3: 'بسپار ۳ (کارخانه اسفنج)',
    4: 'بسپار ۴',
    5: 'بسپار ۵',
    6: 'بسپار ۶',
  };

  // Category node IDs per factory
  const categoryIds: Record<number, Record<string, number>> = {};

  for (let i = 1; i <= 6; i++) {
    basparIds[i] = idCounter++;
    equipment.push({
      id: basparIds[i],
      name: basparNames[i],
      nodeType: 'factory',
      parentId: rootId,
      level: 1,
      isLeaf: false,
      status: 'active',
    });

    // Add category nodes under each factory
    categoryIds[i] = {};
    EQUIPMENT_CATEGORIES.forEach(cat => {
      const catId = idCounter++;
      categoryIds[i][cat.id] = catId;
      equipment.push({
        id: catId,
        name: cat.label,
        nodeType: 'category',
        equipmentCategory: cat.id,
        parentId: basparIds[i],
        level: 2,
        isLeaf: false,
        status: 'active',
        iconName: cat.icon,
      });
    });
  }

  // Helper: get category parent for an equipment item
  const getCategoryParent = (eq: any, factoryNum: number): number => {
    const cat = getEquipmentCategory(eq.name, eq.feCode || eq.pmCode);
    return categoryIds[factoryNum]?.[cat] || categoryIds[factoryNum]?.['production'] || basparIds[factoryNum];
  };

  // Add Memory Foam equipment to Baspar 1
  const conveyorsFoam = MEMORY_FOAM_FACTORY_EQUIPMENT.slice(0, 7);
  const coolers = MEMORY_FOAM_FACTORY_EQUIPMENT.slice(13, 17);
  const conveyorsStorage = MEMORY_FOAM_FACTORY_EQUIPMENT.slice(7, 13);

  // Conveyors → ترابری
  [...conveyorsFoam, ...conveyorsStorage].forEach((eq) => {
    equipment.push({
      id: idCounter++,
      ...eq,
      nodeType: 'machine',
      equipmentCategory: 'transport',
      parentId: categoryIds[1]['transport'],
      level: 3,
      isLeaf: true,
      status: 'active',
    });
  });

  // Coolers → ایمنی و پشتیبانی
  coolers.forEach((eq) => {
    equipment.push({
      id: idCounter++,
      ...eq,
      nodeType: 'machine',
      equipmentCategory: 'safety',
      parentId: categoryIds[1]['safety'],
      level: 3,
      isLeaf: true,
      status: 'active',
    });
  });

  // Lab equipment → اندازه‌گیری
  LAB_EQUIPMENT.forEach((eq) => {
    equipment.push({
      id: idCounter++,
      ...eq,
      nodeType: 'machine',
      equipmentCategory: 'measuring',
      parentId: categoryIds[1]['measuring'],
      level: 3,
      isLeaf: true,
      status: 'active',
    });
  });

  // labUnitId for backward compatibility
  const labUnitId = categoryIds[1]['measuring'];

  return { equipment, basparIds, rootId, labUnitId, categoryIds };
}

// Assign extra equipment to correct Baspar + category
export function assignBasparParent(eq: any, basparIds: Record<number, number>, labUnitId: number, categoryIds?: Record<number, Record<string, number>>): number {
  const code = eq.feCode || eq.pmCode || eq.serialNumber || '';
  const factoryNum = getBasparFactory(code);
  
  if (categoryIds) {
    const cat = getEquipmentCategory(eq.name, eq.feCode);
    return categoryIds[factoryNum]?.[cat] || categoryIds[factoryNum]?.['production'] || basparIds[factoryNum];
  }
  
  const isLab = eq.location?.includes('آزمایشگاه') || eq.feCode?.startsWith('SC-');
  if (isLab) return labUnitId;
  return basparIds[factoryNum] || basparIds[1];
}

// Rest of seed data functions unchanged...
export function generateMockMaintenanceLogs(equipment: any[]) {
  const logs: any[] = [];
  let logId = 1;
  const startDate = new Date(2026, 2, 21);
  const today = new Date();
  const technicians = ['حسن شاطری', 'حافظ بایرامیان', 'محمود محمود آبادی', 'احمد کاووسی', 'اصغر رضایی', 'رضا حاجی امینی'];
  const machineEquipment = equipment.filter((e: any) => e.isLeaf);

  machineEquipment.forEach((eq: any) => {
    const weeks = Math.floor((today.getTime() - startDate.getTime()) / (7 * 24 * 60 * 60 * 1000));
    for (let w = 0; w < Math.min(weeks, 20); w++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + w * 7);
      if (date > today) break;
      if (Math.random() > 0.85) continue;
      logs.push({
        id: logId++, equipmentId: eq.id, activityType: 'pm',
        title: 'سرویس هفتگی - ' + eq.name,
        description: 'بازرسی کامل، روغن‌کاری و تمیزکاری دوره‌ای',
        performedBy: technicians[Math.floor(Math.random() * technicians.length)],
        performedDate: date.toISOString().split('T')[0],
        durationMinutes: 30 + Math.floor(Math.random() * 30),
        cost: Math.floor(Math.random() * 500000),
        outcome: 'successful', isMockData: true,
      });
    }
    if (Math.random() > 0.4) {
      const numRepairs = Math.floor(Math.random() * 3) + 1;
      for (let r = 0; r < numRepairs; r++) {
        const date = new Date(startDate);
        const weeks2 = Math.floor((today.getTime() - startDate.getTime()) / (7 * 24 * 60 * 60 * 1000));
        date.setDate(date.getDate() + Math.floor(Math.random() * (weeks2 * 7)));
        if (date > today) continue;
        logs.push({
          id: logId++, equipmentId: eq.id, activityType: 'repair',
          title: 'تعمیر - ' + ['نشتی روغن', 'شل بودن اتصالات', 'خرابی بلبرینگ', 'مشکل الکتریکی'][r % 4],
          performedBy: technicians[Math.floor(Math.random() * technicians.length)],
          performedDate: date.toISOString().split('T')[0],
          durationMinutes: 60 + Math.floor(Math.random() * 180),
          cost: Math.floor(Math.random() * 3000000) + 500000,
          outcome: 'successful', isMockData: true,
        });
      }
    }
  });
  return logs;
}

export function buildInitialPersonnel() { return []; }

export function buildInitialSuppliers() {
  return [
    { id: 1, name: 'شرکت تجهیزات صنعتی پارس', contactPerson: 'مهندس رضوی', phone: '02188776655', category: 'قطعات مکانیکی', rating: 4.5, isActive: true },
    { id: 2, name: 'تامین قطعات الکتریک', contactPerson: 'آقای کاظمی', phone: '02144332211', category: 'قطعات الکتریکی', rating: 4.2, isActive: true },
    { id: 3, name: 'بازرگانی روغن صنعتی ایران', contactPerson: 'خانم احمدی', phone: '02155667788', category: 'روغن و روانکار', rating: 4.8, isActive: true },
    { id: 4, name: 'شرکت مهندسی دقیق', contactPerson: 'مهندس نوری', phone: '02199887766', category: 'کالیبراسیون', rating: 4.9, isActive: true },
  ];
}

export function buildInitialSpareParts() {
  return [
    { id: 1, partNumber: 'BL-6205', name: 'بلبرینگ 6205', category: 'بلبرینگ', unit: 'عدد', currentStock: 24, minStock: 10, unitCost: 450000, location: 'انبار قطعات - قفسه A1' },
    { id: 2, partNumber: 'FL-20', name: 'فیلتر هوا 20 میکرون', category: 'فیلتر', unit: 'عدد', currentStock: 8, minStock: 15, unitCost: 180000, location: 'انبار قطعات - قفسه B2' },
    { id: 3, partNumber: 'OL-ISO-VG68', name: 'روغن هیدرولیک VG68', category: 'روغن', unit: 'بشکه', currentStock: 12, minStock: 5, unitCost: 3500000, location: 'انبار روغن' },
    { id: 4, partNumber: 'BL-VB-A12', name: 'تسمه V-belt A12', category: 'تسمه', unit: 'عدد', currentStock: 6, minStock: 8, unitCost: 320000, location: 'انبار قطعات - قفسه C3' },
    { id: 5, partNumber: 'SN-SEAL-25', name: 'کاسه نمد 25mm', category: 'آب‌بند', unit: 'عدد', currentStock: 30, minStock: 20, unitCost: 85000, location: 'انبار قطعات - قفسه A2' },
    { id: 6, partNumber: 'SC-M10', name: 'پیچ و مهره M10', category: 'اتصالات', unit: 'بسته', currentStock: 15, minStock: 10, unitCost: 220000, location: 'انبار قطعات - قفسه D1' },
  ];
}
