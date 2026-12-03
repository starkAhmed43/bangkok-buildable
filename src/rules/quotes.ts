export interface Quote {
  /** `title` and `titleTh` are our own labels, not law text. */
  title: string;
  titleTh: string;
  clause: string;
  th: string;
  en: string;
}

/**
 * Thai text is copied from the research notes, with Thai digits written as Arabic digits. A quote
 * that is only part of a clause starts or ends with "…". English is our own translation. A reading
 * that the quote does not state begins "Our reading:".
 */
export const QUOTES = {
  far: {
    title: 'Floor area ratio',
    titleTh: 'อัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดิน',
    clause: 'Plan ข้อ 17(1)',
    th: '(1) มีอัตราส่วนพื้นที่อาคารรวมต่อพื้นที่ดินไม่เกิน 8 : 1',
    en: 'Total floor area to plot area is at most 8 : 1.',
  },
  osr: {
    title: 'Open space ratio',
    titleTh: 'อัตราส่วนของที่ว่างต่อพื้นที่อาคารรวม',
    clause: 'Plan ข้อ 17(2)',
    th: '(2) มีอัตราส่วนของที่ว่างต่อพื้นที่อาคารรวมไม่น้อยกว่าร้อยละสี่',
    en: 'Open space is at least 4% of total floor area.',
  },
  pervious: {
    title: 'Planting area (pervious)',
    titleTh: 'พื้นที่น้ำซึมผ่านได้เพื่อปลูกต้นไม้',
    clause: 'Plan ข้อ 17(2)',
    th: '… และให้มีพื้นที่น้ำซึมผ่านได้เพื่อปลูกต้นไม้ไม่น้อยกว่าร้อยละห้าสิบของพื้นที่ว่าง',
    en: 'The pervious area for planting is at least 50% of the open space.',
  },
  openMr33: {
    title: 'Open space, share of plot (MR 33)',
    titleTh: 'ที่ว่าง ร้อยละของพื้นที่ดิน',
    clause: 'MR 33 ข้อ 6(1)',
    th: 'อาคารที่อยู่อาศัยต้องมีที่ว่างไม่น้อยกว่าร้อยละ 30 ของพื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร',
    en: 'A residential building needs open space of at least 30% of the plot area.',
  },
  openMr33Other: {
    title: 'Open space, share of plot (MR 33)',
    titleTh: 'ที่ว่าง ร้อยละของพื้นที่ดิน',
    clause: 'MR 33 ข้อ 6(2)',
    th: 'อาคารพาณิชย์ โรงงาน อาคารสาธารณะ และอาคารอื่นที่ไม่ได้ใช้เป็นที่อยู่อาศัยต้องมีที่ว่างไม่น้อยกว่าร้อยละ 10 ของพื้นที่ดินที่ใช้เป็นที่ตั้งอาคาร แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยรวมอยู่ด้วยต้องมีที่ว่างตาม (1)',
    en: 'A commercial or other non-residential building needs open space of at least 10% of the plot area. If it also holds housing, rule (1) applies.',
  },
  openBylaw: {
    title: 'Open space, share of plot (bylaw)',
    titleTh: 'ที่ว่าง ร้อยละของพื้นที่ดิน (ข้อบัญญัติ)',
    clause: 'BMA bylaw 2544 ข้อ 52(1)',
    th: 'อาคารอยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 30 ใน 100 ส่วนของพื้นที่ดิน',
    en: 'A residential building needs open space of at least 30 parts in 100 of the plot area.',
  },
  openBylawOther: {
    title: 'Open space, share of plot (bylaw)',
    titleTh: 'ที่ว่าง ร้อยละของพื้นที่ดิน (ข้อบัญญัติ)',
    clause: 'BMA bylaw 2544 ข้อ 52(2)',
    th: 'ห้องแถว ตึกแถว อาคารพาณิชย์ โรงงาน อาคารสาธารณะและอาคารอื่น ซึ่งไม่ได้ใช้เป็นที่อยู่อาศัย ต้องมีที่ว่างไม่น้อยกว่า 10 ใน 100 ส่วนของพื้นที่ดิน แต่ถ้าอาคารนั้นใช้เป็นที่อยู่อาศัยด้วยต้องมีที่ว่างตาม (1)',
    en: 'A non-residential building needs open space of at least 10 parts in 100 of the plot area. If it also holds housing, rule (1) applies.',
  },
  openMr55: {
    title: 'Open space, share of largest floor (MR 55)',
    titleTh: 'ที่ว่าง ร้อยละของพื้นที่ชั้นที่มากที่สุด',
    clause: 'MR 55 ข้อ 33',
    th: 'อาคารอยู่อาศัย และอาคารอยู่อาศัยรวม ต้องมีที่ว่างไม่น้อยกว่า 30 ใน 100 ส่วนของพื้นที่ชั้นใดชั้นหนึ่งที่มากที่สุดของอาคาร … ไม่น้อยกว่า 10 ใน 100 ส่วน ของพื้นที่ชั้นใดชั้นหนึ่งที่มากที่สุด',
    en: 'A residential building, or a residential building with many units, needs open space of at least 30 parts in 100 of its largest floor. Another building needs 10 parts in 100. Our reading: the 10% plot rule always meets that.',
  },
  parking: {
    title: 'Parking',
    titleTh: 'ที่จอดรถ',
    clause: 'BMA bylaw 2544 ข้อ 84',
    th: 'อาคารหรือส่วนหนึ่งส่วนใดของอาคารหลังเดียว หรือหลายหลังที่เป็นอาคารประเภทที่ต้องมีที่จอดรถ ... ต้องจัดให้มีที่จอดรถตามจำนวนที่กำหนดของแต่ละประเภท',
    en: 'Each building type must provide the stall count set for its use.',
  },
  setbackNarrow: {
    title: 'Road setback, road under 6 m',
    titleTh: 'ระยะร่นจากถนนสาธารณะ กว้างน้อยกว่า 6 เมตร',
    clause: 'MR 55 ข้อ 41 para 1',
    th: 'ถนนสาธารณะที่มีความกว้างน้อยกว่า 6 เมตร ให้ร่นแนวอาคารห่างจากกึ่งกลางถนนสาธารณะอย่างน้อย 3 เมตร',
    en: 'Next to a public road narrower than 6 m, the building line is at least 3 m from the road centreline.',
  },
  setbackUnder10: {
    title: 'Road setback, road under 10 m',
    titleTh: 'ระยะร่นจากถนนสาธารณะ กว้างน้อยกว่า 10 เมตร',
    clause: 'MR 55 ข้อ 41 para 2(1)',
    th: 'ถ้าถนนสาธารณะนั้นมีความกว้างน้อยกว่า 10 เมตร ให้ร่นแนวอาคารห่างจากกึ่งกลางถนนสาธารณะอย่างน้อย 6 เมตร',
    en: 'If the public road is narrower than 10 m, the building line is at least 6 m from the road centreline.',
  },
  setback10to20: {
    title: 'Road setback, road 10 to 20 m',
    titleTh: 'ระยะร่นจากถนนสาธารณะ กว้าง 10 ถึง 20 เมตร',
    clause: 'MR 55 ข้อ 41 para 2(2)',
    th: 'ถ้าถนนสาธารณะนั้นมีความกว้างตั้งแต่ 10 เมตรขึ้นไป แต่ไม่เกิน 20 เมตร ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 1 ใน 10 ของความกว้างของถนนสาธารณะ',
    en: 'If the road is 10 to 20 m wide, the building line is at least one tenth of the road width from the road boundary.',
  },
  setbackOver20: {
    title: 'Road setback, road over 20 m',
    titleTh: 'ระยะร่นจากถนนสาธารณะ กว้างเกิน 20 เมตร',
    clause: 'MR 55 ข้อ 41 para 2(3)',
    th: 'ถ้าถนนสาธารณะนั้นมีความกว้างเกิน 20 เมตรขึ้นไป ให้ร่นแนวอาคารห่างจากเขตถนนสาธารณะอย่างน้อย 2 เมตร',
    en: 'If the road is wider than 20 m, the building line is at least 2 m from the road boundary.',
  },
  setbackLow: {
    title: 'Road setback, low building',
    titleTh: 'ระยะร่นจากถนนสาธารณะ อาคารไม่สูง',
    clause: 'MR 55 ข้อ 41 para 2',
    th: '… อาคารที่สูงเกินสองชั้นหรือเกิน 8 เมตร ห้องแถว ตึกแถว บ้านแถว อาคารพาณิชย์ โรงงาน อาคารสาธารณะ ป้ายหรือสิ่งที่สร้างขึ้นสำหรับติดหรือตั้งป้าย หรือคลังสินค้า ที่ก่อสร้างหรือดัดแปลงใกล้ถนนสาธารณะ …',
    en: 'The strip rules cover a building above 2 floors or 8 m, and the listed types. Our reading: a lower building on a road of 6 m or more has no setback in this clause.',
  },
  waterNarrow: {
    title: 'Water setback, channel under 10 m',
    titleTh: 'ระยะร่นจากแหล่งน้ำสาธารณะ กว้างน้อยกว่า 10 เมตร',
    clause: 'MR 55 ข้อ 42',
    th: 'อาคารที่ก่อสร้างหรือดัดแปลงใกล้แหล่งน้ำสาธารณะ เช่น แม่น้ำ คู คลอง ลำราง หรือลำกระโดง ถ้าแหล่งน้ำสาธารณะนั้นมีความกว้างน้อยกว่า 10 เมตร ต้องร่นแนวอาคารให้ห่างจากเขตแหล่งน้ำสาธารณะนั้นไม่น้อยกว่า 3 เมตร',
    en: 'A building near public water such as a river, ditch or canal must keep its building line at least 3 m from the water boundary when the water is narrower than 10 m. Our reading: the plot edge stands in for the water boundary, the rule applies at any building height, and the tool uses the width you enter.',
  },
  waterWide: {
    title: 'Water setback, channel 10 m or wider',
    titleTh: 'ระยะร่นจากแหล่งน้ำสาธารณะ กว้างตั้งแต่ 10 เมตรขึ้นไป',
    clause: 'MR 55 ข้อ 42',
    th: '… แต่ถ้าแหล่งน้ำสาธารณะนั้นมีความกว้างตั้งแต่ 10 เมตรขึ้นไป ต้องร่นแนวอาคารให้ห่างจากเขตแหล่งน้ำสาธารณะนั้นไม่น้อยกว่า 6 เมตร',
    en: 'If the public water is 10 m wide or more, the building line is at least 6 m from the water boundary. Our reading: the plot edge stands in for the water boundary, and the rule applies at any building height.',
  },
  waterLarge: {
    title: 'Water setback, lake, marsh or sea',
    titleTh: 'ระยะร่นจากแหล่งน้ำสาธารณะขนาดใหญ่',
    clause: 'MR 55 ข้อ 42',
    th: 'สำหรับอาคารที่ก่อสร้างหรือดัดแปลงใกล้แหล่งน้ำสาธารณะขนาดใหญ่ เช่น บึง ทะเลสาบ หรือทะเล ต้องร่นแนวอาคารให้ห่างจากเขตแหล่งน้ำสาธารณะนั้นไม่น้อยกว่า 12 เมตร',
    en: 'A building near large public water such as a marsh, lake or sea must keep its building line at least 12 m from the water boundary. Our reading: the plot edge stands in for the water boundary, and the rule applies at any building height. The clause then exempts bridges, dams, fences, drains, piers, signs, boat yards and open car parking. They do not change the building envelope.',
  },
  height: {
    title: 'Height plane',
    titleTh: 'ความสูงเทียบกับระยะราบจากถนน',
    clause: 'MR 55 ข้อ 44',
    th: 'ความสูงของอาคารไม่ว่าจากจุดหนึ่งจุดใด ต้องไม่เกินสองเท่าของระยะราบวัดจากจุดนั้นไปตั้งฉากกับแนวเขตด้านตรงข้ามของถนนสาธารณะที่อยู่ใกล้อาคารนั้นที่สุด',
    en: 'At any point, building height is at most twice the horizontal distance to the opposite boundary of the nearest public road.',
  },
  heightParallel: {
    title: 'Height plane, two parallel roads',
    titleTh: 'ความสูงเทียบกับระยะราบ ถนนสองสายขนานกัน',
    clause: 'MR 55 ข้อ 45',
    th: 'อาคารหลังเดียวกันซึ่งมีถนนสาธารณะสองสายขนาดไม่เท่ากันขนานอยู่เมื่อระยะระหว่างถนนสาธารณะสองสายนั้นไม่เกิน 60 เมตร และส่วนกว้างของอาคารตามแนวถนนสาธารณะที่กว้างกว่าไม่เกิน 60 เมตร ความสูงของอาคาร ณ จุดใดต้องไม่เกินสองเท่าของระยะราบที่ใกล้ที่สุดจากจุดนั้นไปตั้งฉากกับแนวเขตถนนสาธารณะด้านตรงข้ามของสายที่กว้างกว่า',
    en: 'One building between two parallel roads of unequal width, at most 60 m apart, with a front of at most 60 m on the wider road: the height plane comes from the wider road only.',
  },
  heightCorner: {
    title: 'Height plane, corner of two roads',
    titleTh: 'ความสูงเทียบกับระยะราบ มุมถนนสองสาย',
    clause: 'MR 55 ข้อ 46',
    th: 'อาคารหลังเดียวกันซึ่งอยู่ที่มุมถนนสาธารณะสองสายขนาดไม่เท่ากัน ความสูงของอาคาร ณ จุดใดต้องไม่เกินสองเท่าของระยะราบที่ใกล้ที่สุด จากจุดนั้นไปตั้งฉากกับแนวเขตถนนสาธารณะด้านตรงข้ามของสายที่กว้างกว่า และความยาวของอาคารตามแนวถนนสาธารณะที่แคบกว่าต้องไม่เกิน 60 เมตร สำหรับอาคารซึ่งเป็นห้องแถวหรือตึกแถว ความยาวของอาคารตามแนวถนนสาธารณะที่แคบกว่าต้องไม่เกิน 15 เมตร',
    en: 'A building at the corner of two roads of unequal width: the height plane comes from the wider road only. The building is at most 60 m long along the narrower road. For a row house or shophouse, the length is at most 15 m.',
  },
  side: {
    title: 'Side and rear distance, below 23 m',
    titleTh: 'ระยะห่างจากเขตที่ดินด้านข้างและด้านหลัง',
    clause: 'MR 55 ข้อ 50',
    th: '… (1) อาคารที่มีความสูงไม่เกิน 9 เมตร ผนังหรือระเบียงต้องอยู่ห่างเขตที่ดินไม่น้อยกว่า 2 เมตร (2) อาคารที่มีความสูงเกิน 9 เมตร แต่ไม่ถึง 23 เมตร ผนังหรือระเบียงต้องอยู่ห่างเขตที่ดินไม่น้อยกว่า 3 เมตร',
    en: 'A building up to 9 m high keeps its walls or balconies at least 2 m from the plot line. A building above 9 m and below 23 m keeps them at least 3 m away. Our reading: the clause covers a wall with a window, door, vent or balcony. The lead-in is not quoted here.',
  },
  allRound: {
    title: 'Open space all round the building',
    titleTh: 'ที่ว่างโดยรอบอาคาร',
    clause: 'BMA bylaw 2544 ข้อ 55',
    th: 'อาคารที่มีความสูงไม่เกิน 15 เมตร ต้องมีที่ว่างโดยรอบอาคารไม่น้อยกว่า 1 เมตร ยกเว้นบ้านพักอาศัยที่มีพื้นที่ไม่เกิน 300 ตารางเมตร อาคารที่มีความสูงเกิน 15 เมตร ต้องมีที่ว่างโดยรอบอาคารไม่น้อยกว่า 2 เมตร',
    en: 'A building up to 15 m high keeps at least 1 m of open space all round it, except a house of up to 300 m². A building above 15 m keeps at least 2 m.',
  },
  clearance: {
    title: 'High-rise clearance',
    titleTh: 'ระยะห่างของอาคารสูงและอาคารขนาดใหญ่พิเศษ',
    clause: 'MR 33 ข้อ 4',
    th: 'ส่วนที่เป็นขอบเขตนอกสุดของอาคารสูงหรืออาคารขนาดใหญ่พิเศษไม่ว่าจะอยู่ระดับเหนือพื้นดินหรือต่ำกว่าระดับพื้นดินต้องห่างจากเขตที่ดินของผู้อื่นหรือถนนสาธารณะไม่น้อยกว่า 6.00 เมตร ทั้งนี้ ไม่รวมถึงส่วนที่เป็นฐานรากของอาคาร',
    en: 'The outer edge of a high-rise or extra-large building, above or below ground, is at least 6.00 m from other land or a public road. Foundations do not count.',
  },
  fireRoad: {
    title: 'Fire road',
    titleTh: 'ถนนสำหรับรถดับเพลิง',
    clause: 'MR 33 ข้อ 3',
    th: 'อาคารสูงหรืออาคารขนาดใหญ่พิเศษต้องจัดให้มีถนนที่มีผิวจราจรกว้างไม่น้อยกว่า 6.00 เมตร ที่ปราศจากสิ่งปกคลุมโดยรอบอาคาร เพื่อให้รถดับเพลิงสามารถเข้าออกได้โดยสะดวก',
    en: 'A high-rise or extra-large building needs a road with a surface at least 6.00 m wide, free of cover, all round the building, so that fire engines can enter and leave easily. Our reading: the 6 m clearance strip leaves room for this road. The tool does not check the road surface.',
  },
  access: {
    title: 'Access frontage',
    titleTh: 'ที่ดินติดถนนสาธารณะสำหรับอาคารสูง',
    clause: 'MR 33 ข้อ 2',
    th: 'ที่ดินที่ใช้เป็นที่ตั้งของอาคารสูงหรืออาคารขนาดใหญ่พิเศษที่มีพื้นที่อาคารรวมกันทุกชั้นไม่เกิน 30,000 ตารางเมตร ต้องมีด้านหนึ่งด้านใดของที่ดินนั้นยาวไม่น้อยกว่า 12.00 เมตร ติดถนนสาธารณะที่มีเขตทางกว้างไม่น้อยกว่า 10.00 เมตร …',
    en: 'The plot of a high-rise or extra-large building of up to 30,000 m² needs one side at least 12.00 m long on a public road with a right-of-way of at least 10.00 m. Our reading, from the notes and not in this quote: above 30,000 m², the road must be at least 18.00 m.',
  },
  farCap: {
    title: 'National FAR cap',
    titleTh: 'อัตราส่วนพื้นที่อาคารรวมสูงสุด',
    clause: 'MR 33 ข้อ 5',
    th: 'ต้องมีค่าสูงสุดของอัตราส่วนพื้นที่อาคารรวมกันทุกชั้นของอาคารทุกหลังต่อพื้นที่ดินที่ใช้เป็นที่ตั้งอาคารไม่เกิน 10 ต่อ 1',
    en: 'Total floor area of all buildings to plot area is at most 10 : 1.',
  },
  useHotel: {
    title: 'Use condition, hotel',
    titleTh: 'เงื่อนไขการใช้ประโยชน์ โรงแรม',
    clause: 'Plan ข้อ 17 item 8',
    th: 'เว้นแต่ที่ตั้งอยู่ริมถนนสาธารณะที่มีขนาดเขตทางไม่น้อยกว่า 12 เมตร หรือตั้งอยู่ภายในระยะ 500 เมตร จากบริเวณโดยรอบสถานีรถไฟฟ้าขนส่งมวลชน',
    en: 'A hotel of more than 80 rooms is banned unless it is on a public road with a right-of-way of at least 12 m, or within 500 m of a mass-transit rail station.',
  },
  useRail: {
    title: 'Use condition, road or rail',
    titleTh: 'เงื่อนไขการใช้ประโยชน์ ถนนหรือสถานีรถไฟฟ้า',
    clause: 'Plan ข้อ 17 items 9 and 10',
    th: '… หรือภายในระยะ 500 เมตร จากสถานีรถไฟฟ้า …',
    en: 'The quote gives only the rail part: or within 500 m of a rail station. Our reading of the rest: large commerce or office use needs a road of 12 m, or 16 m above 10,000 m² of commerce.',
  },
  useNone: {
    title: 'Use condition',
    titleTh: 'เงื่อนไขการใช้ประโยชน์',
    clause: 'Plan ข้อ 17',
    th: 'ที่ดินประเภทนี้ ห้ามใช้ประโยชน์ที่ดินเพื่อกิจการตามที่กำหนด ดังต่อไปนี้',
    en: 'This zone bans the uses listed below. The list has no condition for residential buildings or for small commercial buildings.',
  },
} satisfies Record<string, Quote>;
