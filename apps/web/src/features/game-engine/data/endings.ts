import { getTotalNetWorth } from '../../finance/finance-engine';
import type { GameRunState } from '../types';

export interface EndingDefinition {
  id: string;
  title: string;
  reason: string;
}

export function evaluateEnding(state: GameRunState): EndingDefinition | null {
  const netWorth = getTotalNetWorth(state);
  const hasFlag = (flag: string) => state.flags.includes(flag);

  if (state.stats.hp <= 0) {
    return {
      id: 'burnout-body',
      title: 'นักรบคีย์บอร์ดผู้ล่วงลับหน้าจอ',
      reason: 'ร่างกายพังจากการโหมงานและอดนอนสะสม (HP หมด)',
    };
  }

  if (state.stats.sanity <= 0) {
    return {
      id: 'burnout-mind',
      title: 'อดีตเทพโค้ดผู้หนีเข้าสวนทุเรียนสงบใจ',
      reason: 'ความเครียดสะสมจน Burnout ขั้นสุด (Sanity หมด)',
    };
  }

  if (
    netWorth <= -120000 &&
    (hasFlag('loan_shark_debt') || state.finance.debts['loan-shark'] > 0)
  ) {
    return {
      id: 'loan-shark-collapse',
      title: 'ตำนานหนี้นอกระบบประตู 108',
      reason: 'ดอกเบี้ยหนี้นอกระบบท่วมจนต้องปิดฉากเส้นทางชีวิต',
    };
  }

  if (netWorth <= -150000) {
    return {
      id: 'bankrupt-yolo',
      title: 'ผู้กล้าซิ่งวัดดวงแห่งแดนใต้',
      reason: 'การเงินติดลบหนักเกินกว่าจะประคองตัวได้',
    };
  }

  if (state.university.retired && state.age >= 24 && !hasFlag('recovered_from_retire')) {
    return {
      id: 'coe-retired-legend',
      title: 'ตำนานซิ่ว-รีไทร์แต่ใจยังเป็น CoE',
      reason: 'ถูกคัดชื่อออกจากการเรียน CoE และเลือกเริ่มต้นเส้นทางใหม่นอกระบบ',
    };
  }

  if (state.age < 72) {
    return null;
  }

  if (hasFlag('agritech_unicorn') && netWorth >= 4000000) {
    return {
      id: 'agritech-tycoon',
      title: 'เจ้าพ่อ AgriTech แห่งลุ่มน้ำภาคใต้',
      reason: 'นำเทคโนโลยี CoE ยกระดับเกษตรกรรมภาคใต้จนสร้างอาณาจักรระดับประเทศ',
    };
  }

  if (hasFlag('nangtalung_ai_master')) {
    return {
      id: 'cultural-ai-visionary',
      title: 'ศิลปินแห่งชาติยุคดิจิทัล: บิดาแห่งหนังตะลุง AI',
      reason: 'ผสานภูมิปัญญาศิลปะพื้นบ้านใต้เข้ากับปัญญาประดิษฐ์จนดังไกลระดับโลก',
    };
  }

  if (hasFlag('married_nurse') && netWorth >= 2000000) {
    return {
      id: 'psu-love-legend',
      title: 'คู่รักตำนานอ่างเก็บน้ำ ม.อ. ครองรักยันชรา',
      reason: 'สร้างครอบครัวอบอุ่นกับพยาบาล ม.อ. พร้อมฐานะมั่นคงและชีวิตสมดุล',
    };
  }

  if (hasFlag('scholarship_founder') && netWorth >= 3000000) {
    return {
      id: 'coe-benefactor',
      title: 'ปูชนียบุคคลและผู้ก่อตั้งทุนการศึกษา CoE',
      reason: 'ส่งต่อโอกาสให้เด็กภาคใต้รุ่นใหม่เข้าสู่สายวิศวกรรมคอมพิวเตอร์นับร้อยชีวิต',
    };
  }

  if (hasFlag('super_senior') && state.university.graduated && state.stats.tech >= 75) {
    return {
      id: 'super-senior-redemption',
      title: 'ซุปเปอร์ซีเนียร์ผู้พลิกชะตาสู่ Principal Engineer',
      reason: 'แม้เคยเรียนเกิน 4 ปีแต่ไม่เคยยอมแพ้ จนก้าวขึ้นสู่จุดสูงสุดของสายเทค',
    };
  }

  if (netWorth >= 8000000 && state.stats.tech >= 80) {
    return {
      id: 'southern-tech-billionaire',
      title: 'มหาเศรษฐีสถาปนิกระบบระดับตำนาน CoE',
      reason: 'สร้างความมั่งคั่งและผลงานวิศวกรรมซอฟต์แวร์ระดับแนวหน้าตลอดชีวิต',
    };
  }

  if (hasFlag('flood_hero')) {
    return {
      id: 'monsoon-guardian',
      title: 'ผู้พิทักษ์เมืองใต้ด้วยระบบเตือนภัยอัจฉริยะ',
      reason: 'อุทิศความรู้ CoE พัฒนาระบบรับมือมรสุมและน้ำท่วมช่วยผู้คนนับแสน',
    };
  }

  if (state.stats.social >= 80) {
    return {
      id: 'southern-connector',
      title: 'เจ้าพ่อคอนเนกชันและศูนย์รวมใจศิษย์เก่าแดนใต้',
      reason: 'ใช้มิตรภาพและภาษาใจสร้างเครือข่ายที่แข็งแกร่งทั่ว 14 จังหวัดภาคใต้',
    };
  }

  if (state.stats.tech >= 80) {
    return {
      id: 'grandmaster-engineer',
      title: 'ปรมาจารย์วิศวกรรมคอมพิวเตอร์แห่ง ม.อ.',
      reason: 'ทุ่มเทชีวิตให้งานวิศวกรรมและฝากโค้ดระดับตำนานไว้ให้รุ่นหลัง',
    };
  }

  return {
    id: 'balanced-southern-life',
    title: 'ตำนานเด็ก CoE ผู้ใช้ชีวิตอย่างบายใจ',
    reason: 'ผ่านร้อนผ่านหนาว ฝนแปดแดดสี่ จนเกษียณอย่างสงบสุขที่บ้านเกิด',
  };
}
