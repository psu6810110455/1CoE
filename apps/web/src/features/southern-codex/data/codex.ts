export interface SouthernCodexItem {
  id: string;
  term: string;
  pronunciation: string;
  meaning: string;
  context: string;
  category: 'slang' | 'campus' | 'culture' | 'food';
}

export const SOUTHERN_CODEX_ITEMS: SouthernCodexItem[] = [
  {
    id: 'one-night-miracle',
    term: 'One Night Miracle',
    pronunciation: 'วันไนท์มิราเคิล',
    meaning: 'การปั่นแล็บหรืออ่านสอบคืนสุดท้ายก่อนส่งจนผ่านอย่างปาฏิหาริย์',
    context: 'พิธีกรรมลับประจำภาควิชา CoE ที่ต้องแลกด้วย HP และคาเฟอีน',
    category: 'campus',
  },
  {
    id: 'snooker-psu',
    term: 'โต๊ะสนุ้กหน้า ม.อ.',
    pronunciation: 'โต๊ะสนุ้กประตู 108',
    meaning: 'แหล่งรวมตัวคลายเครียดหลังเลิกเรียนของชาววิศวะ',
    context: 'ที่ซึ่งสมการฟิสิกส์การชนถูกนำมาใช้จริงมากกว่าในห้องสอบ',
    category: 'campus',
  },
  {
    id: 'psu-reservoir',
    term: 'อ่างเก็บน้ำ ม.อ.',
    pronunciation: 'อ่างน้ำ ม.อ.',
    meaning: 'แลนด์มาร์กสุดโรแมนติกและจุดวิ่งออกกำลังกายยามเย็นใน ม.อ. หาดใหญ่',
    context: 'ลมพัดเย็นสบาย วิวภูเขาคอหงส์ เป็นจุดนัดพบยอดฮิตของนักศึกษา',
    category: 'campus',
  },
  {
    id: 'sart-duan-sip',
    term: 'สารทเดือนสิบ',
    pronunciation: 'บุญเดือนสิบ',
    meaning: 'ประเพณีทำบุญใหญ่ของชาวภาคใต้เพื่ออุทิศส่วนกุศลให้บรรพบุรุษ',
    context: 'ไฮไลต์คือขนมลา ขนมพอง ขนมเจาะหู และพิธีชิงเปรตอันคึกคัก',
    category: 'culture',
  },
  {
    id: 'roi-raeng',
    term: 'หรอยแรง',
    pronunciation: 'หรอย-แรง',
    meaning: 'อร่อยมาก อร่อยสุด ๆ',
    context: 'คำชมระดับสูงสุดสำหรับร้านติ่มซำ แกงส้ม และโรตีในหาดใหญ่',
    category: 'food',
  },
  {
    id: 'cha-chak',
    term: 'ชาชัก',
    pronunciation: 'ชา-ชัก',
    meaning: 'ชานมปักษ์ใต้ที่ชงด้วยการเทสลับแก้วสูงจนเกิดฟองนุ่ม',
    context: 'เชื้อเพลิงหลักของเด็ก CoE ยามปั่นโปรเจกต์ดึกดื่น',
    category: 'food',
  },
  {
    id: 'laeng-tai',
    term: 'แหลงใต้',
    pronunciation: 'แหลง-ใต้',
    meaning: 'พูดภาษาถิ่นใต้',
    context: 'สกิลติดตัวที่ช่วยลดราคาข้าวแกงและเพิ่มมิตรภาพได้ทันที',
    category: 'slang',
  },
  {
    id: 'bai-jai',
    term: 'บายใจ',
    pronunciation: 'บาย-ใจ',
    meaning: 'สบายใจ โล่งอก ไร้กังวล',
    context: 'ความรู้สึกหลัง Deploy งานผ่านและไม่มีบั๊กแจ้งเตือนวันหยุด',
    category: 'slang',
  },
];
