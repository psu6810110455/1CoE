# 1CoE: Tech Empire — Game Design & Project Reset Brief

เอกสารฉบับข้อความสำหรับ Antigravity — Proposed v2 / 29 ธันวาคม 2569


## 01 — 1CoE: TECH EMPIRE

Game Design Document / Project Reset & AI Team Brief
DESIGN DIRECTION · PROPOSED V2

### จาก Startup สู่บริษัทเทคโนโลยีระดับโลก

Multiplayer Strategy / Business Tycoon / City Builder / Technology Simulation / 2D Pixel Art

 TECHNOLOGY ECONOMY SURVIVAL

### คำสั่งหลักสำหรับ Antigravity

ศึกษาเอกสารนี้ทั้งหมด รวมแผน AI 3 ตัวหน้า 16-22 และตรวจสอบ repository 1CoE ที่มีอยู่จริง จากนั้นวางแผน Reset แนวเกมจาก Southern CoE Life Simulation ไปเป็น 1CoE: Tech Empire โดยใช้ข้อกำหนดในเอกสารเป็นแหล่งอ้างอิงหลัก พัฒนาแบบทีละขั้น เริ่มจากต้นแบบที่เล่นได้จริง และต่อยอดเป็น Multiplayer

- รักษาประวัติ Git, งาน Infrastructure, Kubernetes manifests, Pub/Sub, pipeline และไฟล์ที่ยังใช้ได้ โดยตรวจสอบก่อนนำกลับมาใช้

- ห้ามลบหรือเขียนทับข้อมูลสำคัญ, ระบบ production, secrets, ฐานข้อมูล, branch หลัก หรือ deploy อัตโนมัติโดยไม่ได้รับอนุญาต

- แยก branch ใหม่สำหรับการ redesign; ทำ backup/checkpoint และเสนอแผนการเปลี่ยนแปลงก่อนแก้ส่วนที่ย้อนกลับยาก

- สร้างเกมต้นฉบับ ไม่คัดลอก asset หรือ UI จากเกมอื่น ใช้ pixel art และข้อมูลจำลองของโครงการเอง

**สถานะเอกสาร:** ข้อกำหนดจากทีม + ข้อเสนอ Game Design ที่ยังปรับได้ ชื่อเกม จำนวนทรัพยากร ราคา และค่าคะแนนเป็นค่าเสนอ ไม่ใช่ข้อมูลที่พัฒนาเสร็จแล้ว

**Repository:** github.com/psu6810110455/1CoE
**เวอร์ชันเดิม:** 1coe-life-sim.vercel.app
**จัดทำเพื่อ:** ทีม 1CoE / Antigravity   |   29 ธันวาคม 2569


## 02 — ภาพรวมและหลักการออกแบบ

Vision, player fantasy, differentiators
### แนวคิดหลัก

ผู้เล่นรับบทผู้ก่อตั้ง Startup ที่มีทุน ทรัพยากร พนักงาน และสำนักงานขนาดเล็ก แล้วพัฒนาไปสู่บริษัทที่มีอิทธิพลต่อโลกด้านเทคโนโลยี โดยสร้างเมืองหรือ Tech Campus ของตัวเอง มองเห็นพนักงานและการทำงานจริงผ่านโลก Pixel Art 2D แบบ Top-down

### สามเสาหลัก

| Technology | Economy | Survival |
| --- | --- | --- |
| วิจัยและปลดล็อกเทคโนโลยี พัฒนาและผลิตสินค้า | สร้างรายได้ จัดการคน ทุน พลังงาน ทรัพยากรและตลาด | วางแผนรับมือภัยพิบัติ วิกฤตธุรกิจ และฟื้นตัว |

### เป้าหมายและกลุ่มผู้เล่น

- เล่นคนเดียวเพื่อขยายบริษัทและเมืองอย่างต่อเนื่อง หรือแข่งขันหลายผู้เล่นเพื่อเป็นผู้นำด้านใดด้านหนึ่ง

- ทุกคนมีต้นทุนเริ่มต้นเท่ากันในโหมดแข่งขัน แต่กำหนดกลยุทธ์และเส้นทางของตัวเองได้

- เพื่อนในห้องเรียนเข้าร่วมผ่านมือถือได้โดยไม่ต้องติดตั้งแอป ใช้ QR หรือ Room Code และมี Host Dashboard สำหรับนำเสนอ

- ผู้เล่นทั่วไปเรียนรู้การบริหารเทคโนโลยีผ่านผลลัพธ์จริง ไม่จำเป็นต้องรู้วิศวกรรมคอมพิวเตอร์มาก่อน

### สิ่งที่ทำให้แตกต่าง

- Technology Tree ที่แตกแขนงและเชื่อมหลายสาย ไม่ใช่การกดอัปเกรดแบบเส้นเดียว

- ตลาดและซัพพลายเชนร่วมกัน บริษัทต้องพึ่งพาหรือแข่งขันกัน

- เห็น NPC เดินทางไปทำงาน มีหน้าที่ สถานะ และความคืบหน้าที่ตรวจสอบได้

- ภัยพิบัติระดับเมืองและระดับโลก เช่น สึนามิ ภูเขาไฟระเบิด เอเลี่ยนบุก และความเสี่ยงเชิงเศรษฐกิจ

- รักษาอัตลักษณ์ CoE ด้วยสาย Hardware, Software, Network, Cloud, AI, IoT และเนื้อหาทางวิศวกรรม


## 03 — เส้นทางการเติบโต

Company progression and technology tiers
| Stage | ขอบเขตบริษัท | Milestone ตัวอย่าง |
| --- | --- | --- |
| 01 Startup | สำนักงานเล็ก คนไม่กี่คน | งานแรก ผลิตภัณฑ์แรก กระแสเงินสด |
| 02 Small Business | มีรายได้ประจำและพนักงานเฉพาะทาง | กำไรสม่ำเสมอ ขยายสำนักงาน |
| 03 Tech Corporation | มีโรงงาน/แล็บ บริการและสินค้าของตนเอง | ผลิตภัณฑ์หลายประเภท ตลาดระดับประเทศ |
| 04 Global Enterprise | เครือข่ายธุรกิจ ศูนย์วิจัยและเมืองขนาดใหญ่ | ขยายตลาดและห่วงโซ่อุปทาน |
| 05 Tech Superpower | บริษัทผู้นำเทคโนโลยีระดับโลก | นวัตกรรมเปลี่ยนโลกและชัยชนะเฉพาะทาง |

### Technology Tiers (แยกจากขนาดบริษัท)

ไม่ย้อนกลับไปสร้างอารยธรรมยุคหินในโลกจริง แต่ใช้แนวคิดการพัฒนาจากศูนย์เป็นระดับความสามารถของบริษัท แสดงว่า Startup ยังไม่มีความสามารถผลิตหรือวิจัยแต่ละเทคโนโลยีด้วยตนเอง

| Tier | ตัวอย่างการปลดล็อก |
| --- | --- |
| T1 Foundations | เครื่องมือพื้นฐาน, คณิตศาสตร์, การจัดการข้อมูล, ทรัพยากร |
| T2 Mechanical / Electrical | เครื่องจักร, ไฟฟ้า, วงจร, ระบบพลังงาน |
| T3 Electronics | Transistor, Digital Logic, IC, Microcontroller |
| T4 Computing | CPU, RAM, Storage, OS, Programming |
| T5 Information | Internet, Database, Cloud, Distributed Systems |
| T6 Intelligence | AI, IoT, Robotics, Smart City |
| T7 Frontier | Quantum Computing, Fusion Energy, Space Tech (สมมติ) |

แต่ละสายอาจมีความก้าวหน้าต่างกัน บริษัทขนาดใหญ่ไม่ได้แปลว่ามีเทคโนโลยีทุกประเภท และเทคโนโลยีอนาคตบางชนิดเป็นเนื้อหาเชิงสมมติของเกม


## 04 — สายธุรกิจและห่วงโซ่อุปทาน

Company specialization / business ecosystem
| สายธุรกิจ | ผลผลิต/บริการ | ความต้องการสำคัญ |
| --- | --- | --- |
| Software | แอป, ระบบปฏิบัติการ, SaaS | พนักงาน, Compute, Network |
| Hardware | ชิป, CPU/GPU, อุปกรณ์ | ซิลิคอน, Components, Energy |
| Cloud & Data | Server, Compute, Storage | Hardware, Energy, Network |
| IoT & Network | Sensor, Connectivity, Smart City | Hardware, Software, Network |
| AI | AI Model, Analytics, Automation | Data, Compute, Software |
| Robotics | เครื่องจักร/หุ่นยนต์ | Components, AI, Energy |
| Energy | ไฟฟ้า, แบตเตอรี่, พลังงานสะอาด | วัสดุ, ที่ดิน, โครงสร้างพื้นฐาน |
| Resources | แร่, โลหะ, ซิลิคอน, วัตถุดิบ | แรงงาน, เครื่องจักร, Energy |
| Cybersecurity | บริการป้องกันและความเสถียร | Software, Network, พนักงาน |
| Aerospace | ดาวเทียม, ระบบสื่อสารอวกาศ | Hardware, Network, Energy |

Resources
Energy
**→**
Hardware
Components
**→**
Cloud
Network
**→**
Software
AI / IoT

### ลักษณะความสัมพันธ์

ผู้เล่น A ผลิตชิปให้ B (Cloud) ซึ่งให้เช่า Compute แก่ C (AI) โดย D (Resources) ขายซิลิคอนและ E (Energy) ขายไฟฟ้า หากเกิดการขาดแคลนหรือโรงงานเสียหาย ผลกระทบจะกระจายถึงคู่ค้าผ่านตลาดร่วมและสัญญาส่งมอบ

- เลือกเชี่ยวชาญด้านเดียวหรือขยายธุรกิจข้ามสายได้ โดยแลกกับต้นทุน เงินทุน และความซับซ้อน

- ระบบ NPC เป็นคู่ค้าใน Singleplayer และเป็น market maker สำรองใน Multiplayer เพื่อให้ผู้เล่นสายเฉพาะทางเริ่มต้นได้แม้ไม่มีผู้เล่นครบทุกสาย

- ไม่บังคับให้ผู้เล่นเป็นผู้นำ AI เท่านั้น สายทรัพยากรหรือพลังงานมีเส้นทางชนะของตัวเอง


## 05 — เศรษฐกิจและทรัพยากร

Resource management / production model
| ทรัพยากร | ความหมาย | ค่าเริ่มต้นเสนอ |
| --- | --- | --- |
| Money (G) | ทุน จ่ายเงินเดือน ลงทุน ซื้อขาย | 1,000 |
| Raw Materials | วัตถุดิบก่อสร้าง/ผลิต | 200 |
| Energy | ความจุพลังงาน/รอบ | 100 |
| Workforce | พนักงานที่มีและว่าง | 5 คน |
| Research Points | คะแนนสะสมวิจัย | 0 |
| Components | ชิ้นส่วนแปรรูป | 0 |
| Data | ข้อมูลสำหรับบริการ/AI | 0 |
| Computing Power | กำลังประมวลผลที่ใช้ได้/รอบ | 0 |
| Food / Services | บริการรองรับบุคลากร (ระยะต่อไป) | ตามเมือง |
| Influence | ชื่อเสียงและอิทธิพล | 0 |

### สมดุลและสูตรพื้นฐาน

- Money สิ้นรอบ = เงินเดิม + รายรับสินค้า/บริการ + เงินจากสัญญา - ค่าจ้าง - ค่าเช่า - ต้นทุนการผลิต - ลงทุน

- วัตถุดิบและ Components เป็น Stock สะสมได้; Energy และ Compute เป็น Capacity ต่อรอบที่จองใช้ได้ ส่วนระบบแบตเตอรี่เป็น Storage แยก

- ผลผลิตจริง = ผลผลิตฐาน × ประสิทธิภาพอาคาร × ตัวคูณพนักงาน × ตัวคูณภัยพิบัติ × อัตราทรัพยากรที่เพียงพอ (ไม่เกิน 1)

- ถ้าพลังงาน/วัตถุดิบ/แรงงานไม่พอ ให้ระบบลดผลผลิตหรือหยุดอย่างโปร่งใส ไม่อนุญาตยอดทรัพยากรติดลบโดยไม่มีกลไกหนี้ที่ตั้งใจ

### รายได้และรายจ่าย

รายได้จากสัญญางาน การรับจ้าง พัฒนา SaaS การขายสินค้า ค่าบริการ Cloud ค่าเช่าระบบ และสิทธิบัตรจำลอง รายจ่ายจากค่าจ้าง ก่อสร้าง พลังงาน วิจัย บำรุงรักษา ประกันภัย และซ่อมแซมหลังวิกฤต

ค่าเริ่มต้นและสูตรทั้งหมดเป็นสมมติฐานสำหรับต้นแบบ ใช้ simulation test ปรับสมดุล; ผู้เล่นเริ่มด้วยสำนักงานและสัญญารายได้พื้นฐานเพื่อไม่ให้เกิดสถานะติดล็อก


## 06 — เมืองและสิ่งปลูกสร้าง

2D top-down tile map / infrastructure
แสดงเมืองแบบ Pixel Art 2D มองจากด้านบน ใช้ Tile Map มีถนน อาคาร พื้นที่อุตสาหกรรม สำนักงาน และพื้นที่พักอาศัย พร้อม zoom / pan / เลือกอาคารได้ แต่ละอาคารมีสถานะ construction, active, paused, damaged และ repair แสดงผลด้วยไอคอน/สี/ข้อความ ไม่ใช่สีเพียงอย่างเดียว

| ประเภทอาคาร | หน้าที่ | ต้นทุนตัวอย่าง G |
| --- | --- | --- |
| Office | รองรับ Software และงานสัญญา | เริ่มต้นมี 1 |
| Mine | ผลิตวัตถุดิบ | 200 |
| Power Plant | พลังงาน +40/รอบ | 300 |
| Research Lab | Research +25/รอบ | 350 |
| Factory | ผลิต Components +15/รอบ | 500 |
| Semiconductor Fab | ผลิต Chip | 900 |
| Data Center | เพิ่ม Compute Capacity | 1,200 |
| AI Research Center | วิจัย AI/ Data | 2,000 |
| Housing / Services | เพิ่มความสุข ลดเวลาเดินทาง | ระยะต่อไป |
| Emergency Center | เตือนภัย ลดความเสียหาย | ระยะต่อไป |

### กลไกการก่อสร้าง

- ลาก/เลือกตำแหน่งใน Grid พร้อม Preview, ตรวจชนอาคาร พื้นที่ว่าง ต้นทุนและสิทธิ์เจ้าของก่อนยืนยัน

- ถนนหรือเส้นทางเชื่อมพนักงานกับอาคาร; ปรับผังเมืองเพื่อลดเวลาเดินทางและเพิ่มประสิทธิภาพ

- ระบบพลังงาน ความปลอดภัย ความแออัด มลพิษ น้ำท่วม และความเสียหายส่งผลต่อพื้นที่ต่าง ๆ

- เลือกอาคารเพื่อดูสถานะคนงาน ผลผลิตต่อรอบ ค่าใช้จ่าย Research ที่ปลดล็อก และปุ่มอัปเกรด/ซ่อม

MVP: ใช้แผนที่ขนาดจำกัด, grid pathfinding แบบง่าย, สไปรต์เคลื่อนไหวพื้นฐาน และอาคาร 6 ชนิดก่อน; ไม่ทำโลก 3D


## 07 — Technology Tree และการวิจัย

Branches, prerequisites, cross-technology
### สายหลักและลำดับการวิจัย

| สาย | เส้นทางตัวอย่าง |
| --- | --- |
| Hardware | Materials → Electricity → Semiconductor → Transistor → Digital Logic → IC → CPU/GPU → Accelerator |
| Software | Mathematics → Logic → Algorithm → Programming → OS/Applications → Compiler → Advanced Software |
| Network & Cloud | Communication → Network → Internet → Distributed Systems → Virtualization → Container → Cloud → Orchestration |
| AI | Math + Statistics + Programming → Data Processing → ML → Neural Network → Deep Learning → AI Model |
| IoT / Robotics | Microcontroller + Network + Software → Sensor → IoT Gateway → Smart City → Automation/Robotics |
| Energy / Resources | Mining → Refining → Renewable Energy → Battery → Smart Grid → Advanced Energy |

### Cross-Technology

- Computer System ต้องมี CPU + Memory + OS; Cloud ต้องมี Server + Network + Virtualization

- Advanced AI ต้องมี ML + Data + Compute; Smart City ต้องมี IoT + Cloud + Energy

- Frontier Tech เช่น Quantum, Fusion, Space และ AGI จำลองเป็นระยะปลายเกม ใช้การรวมหลายสายและโครงการวิจัยขนาดใหญ่

### วิธีวิจัย

เลือกเทคโนโลยีจาก Tree ที่เห็น Prerequisite ชัดเจน มี Research Cost, ระยะเวลา, และผลที่ปลดล็อก ใช้ Research Points หรือบุคลากรวิจัย ตรวจสอบเงื่อนไขสำเร็จก่อนเพิ่มความสามารถที่ฝั่ง Server

- เทคโนโลยีสามารถเพิ่ม Productivity, ลดค่าใช้จ่าย, เพิ่ม Capacity, ปลดล็อกอาคาร/สินค้าใหม่

- ระบบสิทธิบัตรจำลอง: ผู้ค้นพบก่อนรับ Innovation หรือ Royalty ชั่วคราว แต่ไม่ปิดกั้นคู่แข่งถาวร

- MVP มี 25-30 เทคโนโลยี ใน 4 สายหลักก่อน; สามารถใช้ข้อมูล JSON/DB เป็นแหล่งกำหนด Tree ไม่ hardcode UI


## 08 — พนักงานและประชากร

NPC simulation / workforce management
พนักงานเป็น NPC ที่เห็นบนแผนที่จริง สามารถเดินทางจากที่พักหรือจุดเข้าเมืองไปยังที่ทำงาน ใช้ภาพตัวละครสไตล์เดียวกัน แสดงสถานะและกิจกรรมที่สัมพันธ์กับอาคารหรือ Job ที่กำหนด

### ประเภทบุคลากร

Software Engineer, Hardware Engineer, Network/Cloud Engineer, AI Researcher, Data Scientist, Technician, Factory Worker, Marketing Officer, Project Manager และ Emergency Response Officer

| สถานะ | ผลต่อการบริหาร |
| --- | --- |
| Skill | ความสามารถ / ประสิทธิภาพในการทำงาน |
| Energy | พลังงานส่วนตัวและเวลาพัก |
| Happiness | ความพึงพอใจและประสิทธิภาพ |
| Health | ผลกระทบจากสภาพแวดล้อมและภัยพิบัติ |
| Stress | ความเครียดจากภาระงาน |
| Loyalty | ความผูกพันกับบริษัทและการลาออก |
| Salary / Role / Task | เงินเดือน ตำแหน่ง งานปัจจุบัน และความคืบหน้า |

### วงจรชีวิตต่อวันในเกม

07:00 ออกจากที่พัก → 08:00 เดินทาง → 09:00 ทำงาน → 12:00 พัก → 13:00 ทำงานต่อ → 17:00 เลิกงาน → 18:00 กลับที่พัก → 22:00 พักผ่อน (เวลาปรับได้ตามอาคารและเหตุการณ์)

- คลิก NPC เพื่อดูชื่อ ตำแหน่ง อารมณ์ งานที่ทำ เป้าหมายการเดินทาง ความมั่งคั่ง/รายได้ และ progress

- จ้าง จัดงาน เปลี่ยนแผนก ฝึกอบรม เพิ่มเงินเดือน หรือปรับสวัสดิการ; NPC มี state เช่น commuting, working, resting, evacuating

- กิจกรรมที่เห็นเป็นการแสดงภาพสอดคล้องกับ state ของเกม ไม่จำเป็นต้องจำลองรายละเอียดทุกเฟรมฝั่ง Server

- พนักงานที่เครียดหรือพักน้อยอาจทำงานได้ลดลง ขอลาออก หรือหยุดงาน; ให้มีวิธีฟื้นฟูที่ชัดเจน


## 09 — ภัยพิบัติและความพร้อม

Disaster system / recovery
| เหตุการณ์ | ผลกระทบ | การเตรียมรับมือ |
| --- | --- | --- |
| Tsunami | พื้นที่ชายฝั่ง น้ำท่วม ถนนขาด โรงงานหยุด | เตือนภัย กำแพง แผนอพยพ |
| Volcanic Eruption | เหมือง/โรงงานเสียหาย มลพิษ วัตถุดิบแพง | ตรวจจับ แหล่งสำรอง |
| Alien Invasion (สมมติ) | วิกฤตโลก พลังงาน/สื่อสารขัดข้อง โอกาสวิจัยพิเศษ | ตรวจจับ ที่หลบภัย ความร่วมมือ |
| Earthquake | อาคาร/ถนนเสียหาย การเดินทางล่าช้า | โครงสร้างทนภัย ตรวจสอบ |
| Global Blackout | Compute และการผลิตหยุด รายได้ลด | พลังงานสำรอง Battery |
| Solar Storm | ดาวเทียมและสื่อสารขัดข้อง | เครือข่าย/อุปกรณ์สำรอง |
| Economic Crisis / Chip Shortage | ราคา รายได้ สัญญาและมูลค่าบริษัทเปลี่ยน | เงินสำรอง กระจายซัพพลายเออร์ |
| Cyber Incident (จำลอง) | บริการหยุด/ประสิทธิภาพลด | ลงทุนความปลอดภัย Backup |
| Pandemic / Meteor Impact | แรงงานลดหรือพื้นที่เสียหาย | บริการสุขภาพ แผนฟื้นตัว |

### World Event เชิงบวก

AI Breakthrough, Rare Mineral Discovery, Market Boom, Government Grant, Green Technology Policy และ Scientific Breakthrough เพิ่มผลผลิต ความต้องการสินค้า หรือโอกาสวิจัยชั่วคราว

### Disaster Readiness

ตัวอย่างคะแนนความพร้อม 0-100: พลังงานสำรอง 25% + ระบบเตือนภัย/ป้องกัน 25% + การแพทย์ 15% + ระบบข้อมูลสำรอง 20% + ทุนฉุกเฉิน 15%

- แต่ละ Event มีระดับความรุนแรง พื้นที่เป้าหมาย ระยะเวลา ผลกระทบและเงื่อนไขสิ้นสุด; บางเหตุการณ์มีสัญญาณเตือน บางเหตุการณ์เกิดทันที

- แสดงอาคารเสียหาย NPC อพยพ และการผลิตที่เปลี่ยนแปลง ให้ผู้เล่นเห็นผลต่อเงินทุน สุขภาพ พลังงาน Supply Chain และเมือง

- มีช่วง Recovery: ซ่อมอาคาร จัดหาแหล่งสำรอง รับความช่วยเหลือจากคู่ค้า และฟื้นตัว; หลีกเลี่ยงเกมจบเพราะสุ่มภัยเพียงครั้งเดียว


## 10 — การเล่นและโหมดแข่งขัน

Core gameplay / real-time and turn-based
### Gameplay Loop

สร้างบริษัท → วางแผนอาคาร/บุคลากร → ผลิตหรือพัฒนาบริการ → สร้างรายได้ → วิจัย → ซื้อขาย/ขยายเมือง → เหตุการณ์โลก → ประเมินผลและฟื้นตัว → รอบต่อไป

### Real-time Simulation

- ใน Singleplayer มี Pause, 1x, 2x, 4x, 8x ตามความเหมาะสม; เกมจำลองกิจกรรมพนักงานอย่างต่อเนื่อง

- ใน Multiplayer Server ควบคุมนาฬิการ่วมกัน ทุกคนมีเวลาเท่ากัน; Host เปลี่ยนความเร็วตามกติกาห้องเท่านั้น

- แนะนำให้ MVP ใช้ synchronized turn/tick (วางแผนพร้อมกัน) แต่แสดง NPC เดินและอาคารทำงานระหว่างรอบให้รู้สึกเหมือน Real-time

- ในแต่ละรอบ: รับทรัพยากร → วางแผน → ส่งคำสั่ง → Server resolve → World event → อัปเดตคะแนน; เริ่มที่ 3 Action Points/รอบ

| ประเภทโหมด | รายละเอียด |
| --- | --- |
| Singleplayer Sandbox | พัฒนาระยะยาว ค้าขายกับ NPC เล่นต่อหลังบรรลุเป้าหมาย |
| Classroom Battle | เป้าหมาย 10-40 คน เล่น 5-10 นาที 12-15 รอบ รอบละประมาณ 20-30 วินาที |
| Competitive Quick Match | เป้าหมาย 2-8 คน แข่งขันด้านเทคโนโลยีและเศรษฐกิจ 10-15 นาที |
| Cooperative / Team | แบ่งสายธุรกิจ ร่วมมือพัฒนาเมืองอัจฉริยะ AI หรือรับมือวิกฤต |
| Full Empire Match | เกมระยะยาว 30-60 นาทีหรือ save/resume ตามขอบเขตภายหลัง |

### Classroom flow

Host สร้างห้อง → แสดง QR/Room Code บนจอ → ผู้เล่นกรอกชื่อ → Lobby Ready → เริ่มพร้อมกัน → แข่งขันหลายรอบ → Leaderboard สด → สรุปผลรายบุคคล

เป้าหมายจำนวนผู้เล่นและระยะเวลายังไม่ใช่ผลทดสอบจริง ต้องทดสอบโหลดและทดสอบสาธิตจากมือถือก่อนอ้างว่ารองรับได้


## 11 — ตลาด ความมั่งคั่ง และชัยชนะ

Economic competition / scoring
### Multiplayer interaction

- Global Market: ราคาจำลองปรับตามอุปสงค์/อุปทานของห้อง; จำกัดราคาและปริมาณเพื่อไม่ให้ระบบพัง

- Trading: ผู้เล่นเสนอซื้อขายหรือแลกเปลี่ยนทรัพยากร ตรวจสอบยอดและยืนยันทั้งสองฝ่ายก่อนดำเนินการแบบ atomic

- Contracts: ส่งมอบวัตถุดิบ พลังงาน ชิป Compute หรือบริการเพื่อรับรายได้ ชื่อเสียง และ Influence

- Alliance / Joint Research: แบ่งปันต้นทุนและผลตอบแทนตามกติกาที่เปิดเผย; เพิ่มหลัง MVP

- ส่วนแบ่งตลาด สิทธิบัตรจำลอง และการแข่งขันเป็นผู้ค้นพบเทคโนโลยีก่อน

### ตัวอย่างเกณฑ์คะแนนรวม (Normalize เป็น 0-100)

| มิติ | น้ำหนักเสนอ | วัดจาก |
| --- | --- | --- |
| Technology | 35% | เทคโนโลยีปลดล็อกและระดับความก้าวหน้า |
| Economy | 25% | มูลค่าบริษัท กำไร กระแสเงินสด |
| Industry | 15% | กำลังผลิตและประสิทธิภาพ |
| Innovation | 15% | ความสำเร็จงานวิจัยและสิทธิบัตร |
| Sustainability/Resilience | 10% | ประสิทธิภาพทรัพยากรและความพร้อมรับภัย |

### Victory Types

Technology Leader, Economic Leader, Hardware Leader, Cloud Leader, AI Leader, Energy/Resources Leader, Resilience Leader และ Overall World Tech Leader สามารถปรับให้มีชัยชนะเฉพาะด้านตามโหมด ผู้เล่นไม่จำเป็นต้องทำทุกสายเพื่อชนะ

### Dashboard และความโปร่งใส

แสดง valuation, cash, revenue, net profit, employee count, happiness, productivity, technology progress, energy stability, disaster readiness, market share, current research, ranking และกราฟ history หลังจบเกม

MVP ใช้คะแนนรวมเมื่อหมดเวลาและรางวัลรายด้าน; แสดงวิธีคิดให้ตรวจสอบได้ ไม่ใช้เงินจริง


## 12 — UI/UX และศิลป์ของเกม

Original 2D pixel art / interface requirements
### Visual direction

Pixel Art 2D Top-down / สำนักงานและ Tech Campus ที่ขยายจนเป็นเมืองเทคโนโลยี มีอาคารและ NPC ที่ดูมีชีวิต ธีม UI แบบ Dark Futuristic Dashboard อ่านง่าย ใช้สีสื่อประเภททรัพยากร พร้อม icon และข้อความ แสดงทั้งมือถือและจอใหญ่

1COE / TECH EMPIRE  ERA 04 · TURN 08

CASH
**12,450 G**

ENERGY
**320**

RESEARCH
**720**

OFFICE

LAB

FACTORY

POWER

DATA

NPC

BUILD   /   RESEARCH   /   MARKET   /   RANKING

### หน้าจอจำเป็น

- Main Menu: Singleplayer, Multiplayer, Continue; Lobby: QR, Code, Ready, Host controls

- City Dashboard: Canvas แผนที่และ toolbar สำหรับก่อสร้าง, ข้อมูลอาคาร, NPC inspector

- Research Tree: เงื่อนไขและ Progress; Employee Management: งานปัจจุบัน ปริมาณงาน ค่าจ้าง

- Market/Trade: ราคาและสัญญา; Event Center: แจ้งภัย สถานะความเสียหาย ซ่อมแซม

- Leaderboard, Match Summary, Settings, Tutorial, Save/Load, Reconnect และสถานะ Offline

แผงด้านบนเป็น Wireframe เชิงโครงสร้างเท่านั้น ไม่ใช่ภาพเกมจริง ใช้ original sprites หรือ assets ที่มีสิทธิ์ใช้งานเท่านั้น


## 13 — ระบบหลังบ้านและการเชื่อมต่อ

Recommended system architecture for Antigravity
Player / Host
Web Client
**⇄**
API +
WebSocket
**⇄**
Game Engine
Room / Market

PostgreSQL
Durable State
**⇄**
Backend
Server Authority
**⇄**
Pub/Sub
Events / WS

| ส่วน | ข้อเสนอ (ตรวจสอบของเดิมก่อน) |
| --- | --- |
| Frontend | React + TypeScript; Phaser 3 สำหรับ 2D; Tiled สำหรับ Tile Map |
| Backend | Node.js + TypeScript; modular monolith สำหรับ MVP |
| Real-time | WebSocket / Socket.IO; authoritative room state |
| Database | PostgreSQL; snapshot ต่อรอบ และ transaction |
| Cache | Redis สำหรับ transient state หากจำเป็น |
| Event messaging | Pub/Sub; ตรวจสอบ provider และ manifest เดิม |
| Infra / Deploy | Docker, Kubernetes, GitHub Actions; Vercel สำหรับ frontend |

### Service boundaries

Room, Game Engine, Research, Economy, Market, Employee, Building, Event, Score และ Auth เป็นโมดูลแยกหน้าที่ ไม่จำเป็นต้องแยกเป็น Microservices ตั้งแต่ต้น

### Event contract

player.joined, room.started, turn.started, player.action_submitted, turn.resolved, building.completed, technology.unlocked, market.updated, disaster.started, disaster.resolved, leaderboard.updated, game.finished

- Server ตรวจสอบ room membership, สิทธิ์ Host, prerequisite, AP, resource balances, deadline และ duplicate action; client ส่ง intent ไม่ส่งคะแนนผลลัพธ์

- ใช้ event id, room id, turn, version และ idempotency; รองรับ reconnect โดยส่ง snapshot + event ที่ขาด

- ใช้ deterministic seed ฝั่ง Server สำหรับเหตุการณ์ที่ต้อง replay ได้; ไม่ expose secrets หรือ future event seed ให้ client

- Database เป็น durable truth; ห้ามให้ข้อมูลชั่วคราวใน client หรือ event stream ทำให้เกิดการซื้อขายซ้ำ


## 14 — ข้อมูล การทดสอบ และการส่งมอบ

Data schema / engineering acceptance
### Database entities ที่เสนอ

| กลุ่ม | ตารางและความสัมพันธ์ |
| --- | --- |
| Room / Match | users, rooms, room_players, matches, player_states |
| City / NPC | buildings, player_buildings, map_tiles, employees, employee_tasks |
| Technology | technologies, tech_prerequisites, player_research |
| Commerce | market_orders, transactions, contracts, alliances |
| Simulation | turn_actions, world_events, snapshots, game_results |

### Acceptance criteria สำหรับ MVP

- สร้างห้องได้ ผู้เล่นอย่างน้อย 2 คนจากคนละ browser เข้า join และเริ่ม/จบรอบเดียวกันได้ โดย Host มีสิทธิ์ควบคุม

- เล่น Singleplayer ได้โดยไม่ต้องมีผู้เล่นอื่น; มี NPC market เพื่อไม่ให้ระบบเศรษฐกิจติดล็อก

- แผนที่ 2D แสดงสำนักงาน อาคาร และ NPC ที่เดินหรือเปลี่ยนสถานะได้; สร้างอาคารได้โดยหักทรัพยากรถูกต้อง

- Research ตรวจ prerequisite และปลดล็อกผลที่นำไปใช้ได้ เช่น เพิ่มกำลังผลิตหรืออาคารใหม่

- เกิดภัยพิบัติจำลองอย่างน้อย 3 ประเภท (สึนามิ, ภูเขาไฟ, เอเลี่ยน) พร้อมแจ้งเตือน ผลกระทบ และการฟื้นฟู

- ซื้อขายพื้นฐานแล้วทรัพยากร/เงินของทั้งสองฝ่ายถูกต้อง; ไม่เกิด duplication หรือยอดติดลบโดยไม่ตั้งใจ

- คะแนนและ Leaderboard อัปเดตตาม server; reconnect แล้ว state ตรงกัน; จบเกมแสดงผลและรางวัลแยกประเภท

- ทดสอบด้วยมือถือและจอ desktop; UI อ่านได้, touch-friendly, ไม่มี secret หลุด, เอกสาร run/deploy ใช้ได้

### Testing

Unit: สูตรเศรษฐกิจ การปลดล็อก ความเสียหาย คะแนน; integration: room, market, save/reconnect, Pub/Sub; E2E: 2+ clients; load test ค่อยเพิ่ม 10, 20, 40 concurrent clients และรายงานผล latency, failure, reconnect, resource utilization ตามจริง

หากระบบจริงยังไม่พร้อม ให้แสดงสถานะอย่างตรงไปตรงมา ห้ามรายงานว่า Cloud/Multiplayer/Load Test ผ่านหากยังไม่ได้ทดสอบ


## 15 — Roadmap และคำสั่ง Reset

Implementation plan / handoff checklist
| Phase | งานและขอบเขต |
| --- | --- |
| 0 Audit & plan | ตรวจ repo/branch, package/workspace, README, apps, shared packages, infrastructure, workflows, env, schema, deploy; ระบุสิ่งที่เก็บและเปลี่ยน |
| 1 Core prototype | ใหม่: map, อาคาร, NPC, resource loop, 4 สายธุรกิจ, 25-30 tech, 3 ภัยพิบัติ, UI dashboard, Singleplayer |
| 2 Multiplayer MVP | Room/QR, Host, server tick, shared market, ranking, reconnect; 2-client test ก่อน |
| 3 Strategy expansion | Contracts, alliance, patent, specialized products, milestones, 10 disaster/event types |
| 4 Infra & QA | ดัดแปลง Docker/K8s/Pub/Sub/CI ตามผล audit, monitoring, load test, staging deploy หลังอนุมัติ |
| 5 Full game | NPC ละเอียด, 10 สายธุรกิจ, future tech, long match, team co-op, progression, achievements |

### คำสั่งส่งต่อให้ Antigravity ดำเนินงาน

- อ่านเอกสารนี้เป็น requirement baseline; หากข้อความขัดกัน ให้ถือ Startup/Tech Corporation และ 2D city+NPC เป็นแนวทางล่าสุด เหนือแนว Life Simulator/ยุคอารยธรรมเดิม

- ก่อนแก้ไฟล์ ให้จัดทำ audit summary, architecture diagram, proposed migration, list KEEP/REFACTOR/REPLACE และรายการความเสี่ยง/สมมติฐาน พร้อมแจ้งว่าต้องการข้อมูลใดเพิ่มเติม

- สร้าง branch เช่น redesign/tech-empire หลังตรวจ working tree; เก็บเวอร์ชันเดิมและรักษา Git history; ไม่ force push, git reset --hard, drop database หรือ deploy production โดยไม่ขออนุมัติ

- เริ่ม Phase 1 ให้เล่นได้ใน local ด้วย assets ต้นฉบับ/placeholder ที่มีสิทธิ์ พร้อม fixture deterministic และ tests แล้วค่อยเพิ่ม Phase 2; เก็บ schema migration แบบย้อนกลับได้

- อัปเดต README, setup instructions, env.example (ไม่มี secrets), GAME_DESIGN, ARCHITECTURE, API/event contracts, change log, checklist และรายงานผลทดสอบ

**หลักสำคัญ:** อย่าเพิ่งพยายามสร้างระบบทั้งหมดในคำสั่งเดียว ให้ Antigravity เสนอแผนตาม repository จริง และส่งมอบ Vertical Slice ที่เล่นได้ก่อน แล้วค่อยขยายระบบอย่างเป็นระยะ


## 16 — AI Team Orchestration

3 independent coding agents / one shared repository
ทีมใช้ AI ทั้งหมด 3 ตัว ได้แก่ Antigravity ของสมาชิกคนที่ 1, Antigravity ของสมาชิกคนที่ 2 และ Codex ของภูวดล (psu6810110496) ให้ทำงานพร้อมกันใน repository เดียว แต่แยก branch และขอบเขตไฟล์อย่างชัดเจน ผู้ใช้แต่ละคนเป็นผู้ควบคุม AI ของตนเอง

AG-1
Frontend & World
**⇄**
GitHub
Issues / PR / Contracts
**⇄**
AG-2
Backend & Simulation

Codex / ภูวดล
Tech Lead, Contracts, Infrastructure, Integration

| Agent / Role | ขอบเขตหลัก / Deliverable |
| --- | --- |
| AG-1 / Antigravity A | Frontend, UI/UX, Phaser 2D map, NPC rendering, building placement, research UI, dashboard, mobile layout, visual assets ต้นฉบับ |
| AG-2 / Antigravity B | Authoritative Game Engine, database, NPC state, economy, research, disasters, market, rooms, WebSocket API และ backend tests |
| CODEX / ภูวดล | Technical coordination, shared contracts, repo bootstrap, Git/CI, Docker/Kubernetes/Pub/Sub, environment, integration/E2E/load test, release checklist |

### การตัดสินใจร่วม

- Codex เสนอ architecture และบันทึก decision; AG-1/AG-2 รีวิว contract ใน issue ก่อนเริ่ม implement; เจ้าของโครงการอนุมัติ decisions ที่กระทบ scope, security, budget หรือ production

- แต่ละ AI อ่าน GDD + AGENTS.md + GitHub Issues/PR ก่อนลงมือ ไม่แก้ขอบเขตทีมอื่นโดยพลการ

- แต่ละงานมี owner คนเดียว Reviewer เป็นอีก agent/สมาชิก และ human maintainer เป็นผู้อนุมัติ merge ตามสิทธิ์ที่กำหนด

นี่เป็นแผนการเชื่อมต่อ ไม่ได้หมายความว่า AI ทั้งสามถูกเชื่อมบัญชีหรือเริ่มแก้ repository แล้ว การสื่อสารข้ามเครื่องต้องตั้งค่า GitHub access และให้แต่ละ AI อ่าน/ตอบผ่านเครื่องมือที่ได้รับอนุญาตก่อน


## 17 — Git Workflow และการแยกไฟล์

Branch protection / ownership / merge rules
### Branch strategy

| Branch | หน้าที่ |
| --- | --- |
| main | เวอร์ชันที่เสถียรเดิม; ไม่ reset หรือลบ |
| redesign/tech-empire | integration branch สำหรับเกมใหม่; สร้างจาก main/ฐานที่ทีมตกลง |
| feat/AG1-<issue>-<slug> | งาน UI/2D ของ Antigravity A |
| feat/AG2-<issue>-<slug> | งาน simulation/backend ของ Antigravity B |
| feat/<slug> | งาน contracts/infra/integration ของ 496 เช่น `feat/monitoring` ระบุเลข Issue ใน PR |
| release/tech-empire-v1 | สร้างภายหลังเมื่อผ่าน gate และเจ้าของอนุมัติ |

### File ownership (ตรวจสอบ path จริงก่อนใช้)

| Path ที่เสนอ | ผู้รับผิดชอบ |
| --- | --- |
| apps/web/** | AG-1 |
| apps/api/**, database migrations | AG-2 |
| packages/shared/**, docs/contracts/** | CODEX; AG-1/AG-2 review |
| infrastructure/**, .github/workflows/**, scripts/ci/** | CODEX |
| docs/decisions/**, AGENTS.md, coordination templates | CODEX + review ร่วม |
| root package/lockfile, workspace config, .env.example | CODEX เป็นเจ้าของการแก้ร่วม; แจ้งล่วงหน้า |

- แต่ละคนใช้ clone/worktree แยกกัน ไม่ทำงานบน working directory เดียวกัน; ตรวจ git status ก่อน switch/merge

- เริ่มทุกงานด้วย git fetch origin และสร้าง feature branch จาก integration ล่าสุด; หาก branch มีงานค้าง ห้าม switch/overwrite จนบันทึกงานอย่างปลอดภัย

- commit เล็กและชัดเจน เช่น feat(game): implement research queue; เปิด PR เข้าสู่ redesign/tech-empire ไม่ push ตรงเข้า main

- sync เมื่อเริ่มงาน/ก่อน PR; แก้ conflict เฉพาะไฟล์ที่ตนเป็นเจ้าของ หรือขอเจ้าของร่วม; ห้าม force push, reset --hard, ลบ branch ของผู้อื่น

- ใช้ branch protection + required CI + human review; lockfile/repo config ใช้ PR แยกเมื่อจำเป็น

ไม่จำเป็นต้องเปิด repository เป็น Public ให้ใช้บัญชี GitHub ของสมาชิกที่ได้รับสิทธิ์เท่าที่จำเป็น


## 18 — การพูดคุยระหว่าง AI

GitHub Issues + PR comments as shared message bus
Git เป็น version control ไม่ใช่ระบบแชตในตัวเอง ให้ใช้ GitHub Issues/PR comments เป็นช่องทางสื่อสารหลักที่เก็บประวัติได้ และใช้ repository docs เป็น shared memory ที่อ่านได้ทุก agent; ไม่ต้องแชร์รหัสผ่านหรือ token ของสมาชิก

| ช่องทาง | การใช้งาน |
| --- | --- |
| GitHub Issues / Project | มอบหมาย owner, priority, dependency, status, acceptance criteria |
| PR comments | รีวิวโค้ด ตอบคำถาม แนบผลทดสอบ และอ้าง commit SHA |
| docs/TEAM_SYNC.md | สรุปสถานะ/ลิงก์ issue และ PR (เจ้าของอัปเดตผ่าน PR) |
| docs/decisions/ADR-xxx.md | การตัดสินใจ architecture/contract ที่ตกลงร่วมกัน |
| docs/contracts/ | API schema, event contract, types, fixture ที่ versioned |

### Protocol ส่งข้อความระหว่าง agent

**SYNC MESSAGE**
From: AG-1 / To: AG-2, CODEX
Issue: #12 / Status: BLOCKED / Priority: P1
Context: city UI ต้องใช้ employee.position จาก API
Request: ยืนยัน type และความถี่อัปเดต
Evidence: path + commit SHA + test/log
Next: AG-2 ตอบใน issue; CODEX review contract; AG-1 ใช้ mock fixture ระหว่างรอ

- ก่อนเริ่ม session: fetch integration, อ่าน AGENTS.md, ดู issue ที่ assigned และ mention ที่เกี่ยวข้อง; ตอบรับงานด้วย CLAIMED พร้อม branch ที่จะใช้

- หากต้องการข้ามขอบเขต ให้ส่ง REQUEST/BLOCKED ไม่แก้ไฟล์ฝ่ายอื่น; เจ้าของตอบ ACK/DECISION แล้วบันทึก contract/ADR หากเปลี่ยน API

- เมื่อเสร็จงานให้ส่ง READY_FOR_REVIEW พร้อม PR, tests, blockers, next steps; หลังรวม PR ส่ง MERGED และ SHA

- ตั้งจังหวะ sync เมื่อเริ่ม/จบ session และเมื่อ contract/PR เปลี่ยน; ไม่อ้างว่า AI จะออนไลน์รับข้อความตลอดเวลา

หาก Antigravity/Codex ไม่มี GitHub connector หรือ CLI ที่ลงชื่อเข้าใช้ ให้สมาชิกคัดลอก issue/PR message ไปส่งใน session ของตนเองก่อน ห้ามสร้างการส่งข้อความอัตโนมัติโดยไม่มีสิทธิ์และการตั้งค่าจริง


## 19 — แผนงานตามลำดับและ dependency

Shared milestones / work assignment
| งาน / Gate | AG-1 | AG-2 | CODEX |
| --- | --- | --- | --- |
| M0: audit | ตรวจ UI/assets | ตรวจ engine/schema | ตรวจ repo/infra; เปิด integration branch, issue และ AGENTS |
| M1: contract | เสนอ UI fields | เสนอ state/action/event schema | รวม versioned shared contract, fixture และ review ทั้งสองฝ่าย |
| M2: vertical slice | map/office/NPC render / mock | state tick, build, research, basic money | CI/build; contract tests; รวม first vertical slice |
| M3: playable core | dashboard/build/research UX | resources, research, NPC, events 3 ชนิด | local integration + regression tests |
| M4: multiplayer | lobby/QR/host/leaderboard | rooms, identity, actions, snapshots, WS | reconnect/e2e 2+ clients, event bridge |
| M5: market / balance | market/trade UI | atomic transactions, NPC market, scoring | integration, perf, review, staging plan |
| M6: demo release | responsive polish | bugfix/state stability | load tests, CI/infra, demo runbook, release gate |

### Issue backlog เริ่มต้น (ID ตัวอย่าง ไม่ใช่ Issue จริง)

| ID / Owner | งาน | Dependency / หลักฐาน |
| --- | --- | --- |
| C-001 / CODEX | Audit + base branch + workflow | M0 / report + PR |
| C-002 / CODEX | Shared schemas + mock fixtures | C-001 / review AG-1, AG-2 |
| A-001 / AG-1 | Tile map, office, NPC | C-002 / screenshot + tests |
| B-001 / AG-2 | Authoritative tick and resources | C-002 / unit tests |
| A-002 / AG-1 | Production UI / research | A-001 / mock+real contract |
| B-002 / AG-2 | Room + events + reconnect | B-001 / integration tests |
| C-003 / CODEX | CI and integration E2E | A-001, B-001 / 2 clients |

Parallel work เริ่มเมื่อ contract baseline ได้รับการ review; AG-1 สามารถใช้ mock/fixture และไม่ต้องรอ backend เสร็จทั้งหมด. ลำดับจริงให้ Codex เสนอหลัง audit และทีมอนุมัติ


## 20 — Contracts, review และคุณภาพ

Single source of truth / integration gates
### Shared Contract V1

- กำหนด schema/state: Room, Player, Company, ResourceBalances, Building, Employee, Research, Event, Trade, Score, Action และ Snapshot; ใช้ type/schema version ที่ทั้ง client/server import จาก shared package

- ทุก action request มี roomId, actionId, turnId, schemaVersion และ payload; server ระบุผู้เล่นจาก session, ไม่เชื่อ playerId/score ที่ client ส่ง

- ทุก event มี eventId, roomId, turnId, sequence/version, type, timestamp และ payload; state snapshot ระบุ lastSequence เพื่อ reconnect ได้

- AG-1 ใช้ mock fixture ตาม schema เดียวกับ AG-2; การแก้ contract ที่ไม่ backward-compatible ต้อง issue + review ทั้งฝ่ายก่อน merge; update tests/fixtures/docs ใน PR เดียว

### Pull Request Template

**Title:** [AG-1|AG-2|CODEX] #issue - summary
**Scope:** ไฟล์ที่แก้ / เหตุผล / dependency
**Contract:** unchanged หรือ ADR/schema version
**Test:** command + ผลจริง + proof
**Risks:** migration/rollback/security
**Reviewers:** ฝ่ายเกี่ยวข้อง + human maintainer
**Definition of Done:** acceptance criteria ครบ, ไม่มี blocker

### Integration & release gates

- CI: format/lint, typecheck, unit, build, contract tests; integration test หลังรวม PR; npm/pnpm/yarn ใช้ตาม repo จริง

- AG-1 ทดสอบ UI ทั้ง desktop/mobile และ fixture; AG-2 ตรวจ invariant ทรัพยากร, action ซ้ำ, room isolation, server tick; CODEX E2E 2 clients, disconnect/rejoin, event order

- ก่อน staging: ทดสอบ seed/replay, 10/20/40 clients ตามเป้าหมาย, แสดง error rate และความเสถียรจริง; แก้ backend offline ก่อน demo

- ห้าม merge หาก CI fail/มี conflict/ไม่มี review/contract แตก; ใช้ revert หรือ PR แก้ไขแทนการเขียนประวัติใหม่

- เก็บ demo runbook, health check, backup และ rollback; production/deployment ที่กระทบผู้ใช้ต้องได้รับอนุมัติจากเจ้าของ

AI ช่วย review ได้ แต่การอนุมัติและการให้สิทธิ์ repo เป็นของสมาชิกมนุษย์ ไม่ใช้ agent อื่นเป็นผู้อนุมัติตัวเอง


## 21 — คำสั่งเปิดงานสำหรับ Codex

Copy-ready role brief / coordination lead
**ให้ภูวดลส่งคำสั่งนี้ให้ Codex**

คุณคือ CODEX (Technical Coordination & Infrastructure Lead) ของโครงการ 1CoE: Tech Empire อ่าน GDD ฉบับนี้ทั้ง 22 หน้าและตรวจ repository ปัจจุบันโดยไม่ทำลายงานเดิม ทำ audit ก่อนแก้ไข ระบุ path จริง, dependencies, CI, manifests, Pub/Sub, deployment และสถานะ working tree

- เสนอ integration branch redesign/tech-empire จากฐานที่ทีมยืนยัน พร้อมแผน KEEP/REFACTOR/REPLACE, rollback และข้อจำกัด; ให้มนุษย์อนุมัติก่อนทำการเปลี่ยนแปลงที่กระทบ production/main

- จัดทำ AGENTS.md, docs/TEAM_SYNC.md, docs/decisions/, docs/contracts/, docs/ROADMAP.md, issue template และ PR template ตามเอกสาร; ตรวจว่าไฟล์เดิมอยู่ที่ใดก่อนสร้าง

- ระบุ agent ID, file ownership, dependency และ acceptance criteria; เตรียม issue backlog แยก AG-1/AG-2/CODEX; มอบหมายผ่าน GitHub Issues ด้วย human consent และสิทธิ์ที่มี

- ประสาน AG-1 และ AG-2 ให้ยืนยัน schema state/action/event ก่อนเขียน implementation; merge shared contracts/fixtures ผ่าน PR ที่ทั้งสองฝ่าย review

- รับผิดชอบเฉพาะ shared contract, infrastructure, CI, integration, E2E, load test และ release gate; ไม่แย่งพัฒนา UI หรือ backend โดยไม่ตกลง

- อ่าน issue/PR comments ก่อนเริ่มงาน ตอบกลับด้วย SYNC MESSAGE; เมื่อพบ blocker ส่งคำขอให้เจ้าของงาน พร้อม commit SHA และหลักฐาน; ไม่อ้างว่าเชื่อม agent ได้จนทดสอบแลกเปลี่ยนข้อความจริง

- รักษา Kubernetes/Pub/Sub เดิมที่ผ่าน audit; ไม่ deploy หรือเปิดสิทธิ์กว้างเอง; ส่ง test/report/PR link ให้ทีมตรวจ

### ผลที่ต้องส่งคืนหลังเริ่ม session แรก

Audit summary, branch plan, ownership matrix ตาม path จริง, shared contract draft, milestone issue backlog, รายการ blockers/คำถาม และแผนเริ่มงาน AG-1/AG-2 ที่ทำพร้อมกันได้หลัง M1

สถานะเริ่มต้น: ยังไม่มีการสร้าง branch/issue/เชื่อมต่อ agent จริงในแชตนี้ ให้ Codex ดำเนินการใน repo ที่ได้รับอนุญาต และให้สมาชิกตรวจสอบก่อนเปิดการพัฒนา


## 22 — คำสั่งเปิดงานสำหรับ Antigravity

Copy-ready roles / separate workstreams
### Antigravity A — AG-1 / Frontend & World

คุณคือ AG-1 ในโครงการ 1CoE: Tech Empire อ่าน GDD, AGENTS.md, issue assigned, contract และ fixture ที่ Codex จัดไว้ใน repository เดียวกัน ทำงานบน feature branch ของตัวเองจาก integration branch ที่ทีมยืนยัน

- รับผิดชอบ apps/web หรือ path จริงที่ตกลง: Phaser 2D map, building placement, NPC visual movement, dashboard, research tree, lobby, market UI, leaderboard, responsive/mobile และ original assets

- ใช้ shared contract จาก packages/shared และ mock fixtures เพื่อพัฒนา UI ไปพร้อม backend; ใช้ server state ใน production ไม่คำนวณคะแนน/ทรัพยากร authoritative เอง

- เมื่อต้องการ API/event/data field ใหม่ ให้เปิด issue หรือ comment REQUEST ถึง AG-2 + CODEX; ห้ามแก้ backend/shared/infra หรือ lockfile โดยพลการ

- ส่ง PR พร้อม screenshots/recording, lint/typecheck/build, UI tests, known issues, commit SHA และ readiness; ตอบ review และ sync ก่อนจบ session

### Antigravity B — AG-2 / Backend & Simulation

คุณคือ AG-2 ในโครงการ 1CoE: Tech Empire อ่าน GDD, AGENTS.md, issue assigned และ shared contract ที่ได้รับ review แล้ว ทำงานบน feature branch ของตัวเองจาก integration branch ที่ทีมยืนยัน

- รับผิดชอบ apps/api หรือ path จริงที่ตกลง: schema/migrations, authoritative simulation, buildings, NPC state, resource loop, research, event/disaster, atomic market transactions, room, WebSocket, reconnect, scoring

- ให้ API/state/event ตรง shared contract และ fixture; หากจำเป็นต้องเปลี่ยน schema ให้เปิด REQUEST ถึง CODEX + AG-1 และรอ review ก่อน merge breaking change

- แยก domain logic ออกจาก transport; ใช้ deterministic seed/tick และ idempotency; ห้ามแก้ UI/infra/shared โดยไม่ประสานเจ้าของ

- ส่ง PR พร้อม unit/integration tests, schema/fixture/docs ที่อ้างอิง, migration/rollback note, commit SHA และ known issues; ตอบ review และ sync ก่อนจบ session

ทั้งสอง AI ต้องใช้ GitHub Issues/PR เป็นช่องทางแลกเปลี่ยนงานตามสิทธิ์ที่ได้รับ ไม่แชร์ token หรือคัดลอก secrets. หากยังไม่ได้เชื่อมเครื่องมือ GitHub ให้มนุษย์ส่งข้อความตาม SYNC MESSAGE เองก่อน
