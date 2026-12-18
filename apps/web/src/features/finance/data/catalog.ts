import type {
  AssetId,
  DebtId,
  InvestmentId,
  PlayerStats,
  SouthernItemId,
} from '../../game-engine/types';

export interface InvestmentProduct {
  id: InvestmentId;
  name: string;
  unitPrice: number;
  monthlyYieldRate: number;
  risk: 'ต่ำ' | 'กลาง' | 'สูง';
  commodityLinked?: boolean;
  description: string;
}

export interface DebtProduct {
  id: DebtId;
  name: string;
  annualInterestRate: number;
  monthlyInterestRate: number;
  maxPrincipal: number;
  socialPenaltyOnBorrow: number;
  description: string;
}

export interface AssetProduct {
  id: AssetId;
  name: string;
  price: number;
  monthlyUpkeep: number;
  bonus: Partial<PlayerStats>;
  appreciates?: boolean;
  description: string;
}

export interface SouthernItemProduct {
  id: SouthernItemId;
  name: string;
  price: number;
  bonus: Partial<PlayerStats>;
  effectLabel: string;
}

export const INVESTMENT_CATALOG: InvestmentProduct[] = [
  {
    id: 'index-fund',
    name: 'กองทุนรวมดัชนี',
    unitPrice: 5000,
    monthlyYieldRate: 0.0055,
    risk: 'ต่ำ',
    description: 'ผลตอบแทนสม่ำเสมอ ความผันผวนต่ำ เหมาะกับสายเซฟ',
  },
  {
    id: 'tea-roti-shares',
    name: 'หุ้นร้านน้ำชา-โรตีหน้า ม.อ.',
    unitPrice: 12000,
    monthlyYieldRate: 0.0115,
    risk: 'กลาง',
    description: 'ลูกค้าเด็กมหาลัยแน่นทุกคืน ปันผลดีช่วงเปิดเทอม',
  },
  {
    id: 'rubber-expansion',
    name: 'ขยายสวนยางพารา-ปาล์ม',
    unitPrice: 25000,
    monthlyYieldRate: 0.014,
    risk: 'กลาง',
    commodityLinked: true,
    description: 'รายได้อิงราคายาง-ปาล์มและฤดูฝนแปดแดดสี่',
  },
  {
    id: 'agritech-startup',
    name: 'สตาร์ทอัพ AgriTech แดนใต้',
    unitPrice: 30000,
    monthlyYieldRate: 0.021,
    risk: 'สูง',
    description: 'เติบโตแรงตามกระแสเทคแต่ผันผวนสูง',
  },
  {
    id: 'snooker-club',
    name: 'ลงขันโต๊ะสนุ้กประตู 108',
    unitPrice: 18000,
    monthlyYieldRate: 0.0165,
    risk: 'สูง',
    description: 'กระแสเงินสดไวในย่านนักศึกษาแต่มีความเสี่ยงสูง',
  },
];

export const DEBT_CATALOG: DebtProduct[] = [
  {
    id: 'student-loan',
    name: 'กองทุน กยศ.',
    annualInterestRate: 0.01,
    monthlyInterestRate: 0.00083,
    maxPrincipal: 240000,
    socialPenaltyOnBorrow: 0,
    description: 'ดอกเบี้ยต่ำมาก 1% ต่อปี สำหรับประคองค่าเทอมและค่าครองชีพ',
  },
  {
    id: 'friend-loan',
    name: 'หนี้ยืมเพื่อน CoE',
    annualInterestRate: 0,
    monthlyInterestRate: 0,
    maxPrincipal: 30000,
    socialPenaltyOnBorrow: -8,
    description: 'ไม่มีดอกเบี้ยแต่กระทบค่า Social และความไว้ใจหากคืนช้า',
  },
  {
    id: 'loan-shark',
    name: 'หนี้นอกระบบ',
    annualInterestRate: 0.96,
    monthlyInterestRate: 0.08,
    maxPrincipal: 100000,
    socialPenaltyOnBorrow: -4,
    description: 'อนุมัติทันทีแต่ดอกเบี้ยโหด 8% ต่อเดือน',
  },
];

export const ASSET_CATALOG: AssetProduct[] = [
  {
    id: 'used-laptop',
    name: 'โน้ตบุ๊กมือสองสายเรียน',
    price: 6500,
    monthlyUpkeep: 150,
    bonus: { tech: 4 },
    description: 'เครื่องคู่ใจปี 1 ลง Linux ลื่นพอปั่นแล็บได้',
  },
  {
    id: 'gaming-laptop',
    name: 'Gaming Laptop สายโค้ด',
    price: 36000,
    monthlyUpkeep: 450,
    bonus: { tech: 12, sanity: 4 },
    description: 'คอมไพล์ไว รัน Docker และ AI Local ได้สบาย',
  },
  {
    id: 'motorcycle',
    name: 'มอเตอร์ไซค์คู่ใจหาดใหญ่',
    price: 48000,
    monthlyUpkeep: 900,
    bonus: { hp: 5, social: 6 },
    description: 'แว้นเข้าตึกวิศวะและไปกินติ่มซำสะดวก ไม่เสียเวลาเดินทาง',
  },
  {
    id: 'southern-land',
    name: 'บ้านและที่ดินภาคใต้',
    price: 1450000,
    monthlyUpkeep: 3500,
    bonus: { sanity: 10, hp: 5 },
    appreciates: true,
    description: 'ทรัพย์สินมั่นคงระยะยาว เพิ่มมูลค่า Net Worth ทุกปี',
  },
];

export const SOUTHERN_ITEM_CATALOG: SouthernItemProduct[] = [
  {
    id: 'khanom-la',
    name: 'ขนมลาเดือนสิบ',
    price: 350,
    bonus: { sanity: 6 },
    effectLabel: 'เสริมพลังใจ +4 ในเหตุการณ์วัฒนธรรมใต้',
  },
  {
    id: 'luang-phor-thuad',
    name: 'เหรียญหลวงพ่อทวด',
    price: 1500,
    bonus: { sanity: 5 },
    effectLabel: 'ลดความเสี่ยงด้านเกรดและการเงินในเหตุการณ์วิกฤต',
  },
  {
    id: 'snooker-cue',
    name: 'ไม้คิวสนุ้กคู่ใจ',
    price: 2800,
    bonus: { social: 6 },
    effectLabel: 'เพิ่ม Social +4 เมื่อเลือกทางเลือกสายสังคม-โต๊ะสนุ้ก',
  },
  {
    id: 'senior-cheatsheet',
    name: 'ชีทสรุปรุ่นพี่ CoE',
    price: 600,
    bonus: { tech: 5 },
    effectLabel: 'เพิ่ม GPA +0.06 ทุกเหตุการณ์สอบหรือแล็บ CoE',
  },
];
