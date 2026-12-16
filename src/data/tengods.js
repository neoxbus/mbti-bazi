// สิบเทพ (十神) — ชื่อบทบาทของเสาแต่ละเสาเมื่อเทียบกับ "ธาตุประจำตัว" (เสาวัน / Day Master)
// กติกามาตรฐาน: ดูความสัมพันธ์ธาตุ 5 ธาตุ แล้วดูว่าหยาง–หยิน ตรงกันหรือกลับกัน
export const TEN_GODS = {
  peer: {
    same: { hanzi: '比肩', pinyin: 'bǐ jiān', thai: 'เพื่อนเคียงบ่า', role: 'คนแบบเดียวกับคุณ — คิดคล้ายกัน ทำคล้ายกัน เป็นได้ทั้งเพื่อนร่วมทางและคู่แข่ง' },
    opposite: { hanzi: '劫财', pinyin: 'jié cái', thai: 'ผู้ชิงทรัพย์', role: 'คนแบบเดียวกันแต่คนละขั้ว — แข็งแกร่งและท้าทาย มักแย่งทรัพยากรกัน' },
  },
  output: {
    same: { hanzi: '食神', pinyin: 'shí shén', thai: 'เทพแห่งการสร้างสรรค์', role: 'สิ่งที่คุณสร้างออกมาอย่างเป็นธรรมชาติ — ผ่อนคลาย มีความสุขกับการทำ และเลี้ยงตัวได้' },
    opposite: { hanzi: '伤官', pinyin: 'shāng guān', thai: 'ผู้ท้าทายกฎ', role: 'สิ่งที่คุณสร้างออกมาแบบแหวกกรอบ — สร้างสรรค์เก่ง กล้าแย้ง และไม่เกรงอำนาจ' },
  },
  wealth: {
    same: { hanzi: '偏财', pinyin: 'piān cái', thai: 'ลาภลอย', role: 'สิ่งที่คุณควบคุม — โอกาสและรายได้ที่มาแบบไม่คาดคิด ต้องกล้าคว้า' },
    opposite: { hanzi: '正财', pinyin: 'zhèng cái', thai: 'ทรัพย์ตรง', role: 'สิ่งที่คุณควบคุม — รายได้ที่มาจากความขยันและความสม่ำเสมอ' },
  },
  authority: {
    same: { hanzi: '七杀', pinyin: 'qī shā', thai: 'ผู้พิชิต', role: 'สิ่งที่ควบคุมคุณ — แรงกดดันที่ทำให้คุณโต แต่ต้องระวังไม่ให้หนักเกินกำลัง' },
    opposite: { hanzi: '正官', pinyin: 'zhèng guān', thai: 'ขุนนาง', role: 'สิ่งที่ควบคุมคุณ — กฎเกณฑ์ที่ทำให้คุณอยู่ในร่องในรอย สงบและน่าเชื่อถือ' },
  },
  resource: {
    same: { hanzi: '偏印', pinyin: 'piān yìn', thai: 'ปัญญาแฝง', role: 'สิ่งที่หล่อเลี้ยงคุณ — ความรู้ลึกเฉพาะทางที่ได้มาทางอ้อม ใช้ได้ในแบบของตัวเอง' },
    opposite: { hanzi: '正印', pinyin: 'zhèng yìn', thai: 'ผู้อุปถัมภ์', role: 'สิ่งที่หล่อเลี้ยงคุณ — ความรู้และการสนับสนุนที่ได้มาตรง ๆ พิสูจน์ได้ และส่งต่อได้' },
  },
};

export const TEN_GOD_FAMILY = {
  peer: 'เพื่อนเคียงบ่า (比肩/劫财)',
  output: 'สิ่งที่คุณสร้างออกมา (食神/伤官)',
  wealth: 'สิ่งที่คุณควบคุม (正财/偏财)',
  authority: 'สิ่งที่ควบคุมคุณ (正官/七杀)',
  resource: 'สิ่งที่หล่อเลี้ยงคุณ (正印/偏印)',
};

// ความสัมพันธ์ธาตุระหว่างธาตุประจำตัว (dm) กับเสาอีกเสา (other)
export function godFamily(dmElement, otherElement, GENERATES, OVERCOMES) {
  if (dmElement === otherElement) return 'peer';
  if (GENERATES[dmElement] === otherElement) return 'output';   // ตัวเองหล่อเลี้ยง
  if (OVERCOMES[dmElement] === otherElement) return 'wealth';   // ตัวเองควบคุม
  if (OVERCOMES[otherElement] === dmElement) return 'authority'; // ถูกควบคุม
  return 'resource';                                            // ถูกหล่อเลี้ยง
}

// ชื่อสิบเทพที่เสานั้นมีเมื่อเทียบกับธาตุประจำตัว
export function tenGod(dmStem, otherStem, GENERATES, OVERCOMES) {
  const family = godFamily(dmStem.element, otherStem.element, GENERATES, OVERCOMES);
  const samePolarity = dmStem.polarity === otherStem.polarity;
  const god = TEN_GODS[family][samePolarity ? 'same' : 'opposite'];
  return {
    family,
    familyLabel: TEN_GOD_FAMILY[family],
    samePolarity,
    ...god,
    relation: {
      peer: 'ธาตุเดียวกัน',
      output: 'ตัวคุณหล่อเลี้ยงเสานี้',
      wealth: 'ตัวคุณควบคุมเสานี้',
      authority: 'เสานี้ควบคุมตัวคุณ',
      resource: 'เสานี้หล่อเลี้ยงตัวคุณ',
    }[family],
  };
}
