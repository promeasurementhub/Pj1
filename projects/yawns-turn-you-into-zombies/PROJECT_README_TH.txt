โปรเจกต์: Yawns Turn You Into Zombies
รูปแบบ: Roblox-style blocky 3D story animation

สถานะไฟล์
- final.json: ไฟล์ลำดับภาพสำหรับ Remotion, 36 ช็อต
- story.json: Storyboard 12 ช่วงที่ขยายเป็น 36 ช็อต
- cast.json: ตัวละคร 6 คน (รวมเด็กชายตัวเอกที่ยังไม่มีชื่อ)
- audio/narration.mp3 และ audio/narration.wav: เสียงพากย์ที่ผู้ใช้อนุมัติ
- words.json: จุดอ้างอิงเวลาตาม 12 ช่วงเรื่อง ใช้ตัดภาพเท่านั้น ไม่แสดงคำบรรยาย
- sounds.json: จุดวางเสียงประกอบ 64 จุด
- ../../public/audio/yawns_turn_you_into_zombies_mix.wav: เสียงพากย์ผสมเสียงประกอบและดนตรีพื้นหลังสังเคราะห์

การตัดสินใจด้านภาพและเสียง
- ปิดคำบรรยายบนหน้าจอทั้งหมด (captions = [])
- โรงเรียน ห้องเรียน ห้องนอน และหอถังน้ำ สร้างจาก Three.js primitives ใน src/engine/sets/chakkaratSchool.ts
- ยาน UFO และลำแสงสร้างจาก Three.js geometry ใน src/engine/vfx/index.ts
- ฝูงซอมบี้เป็น blocky crowd ที่สร้างและเคลื่อนไหวตามเฟรมใน src/engine/avatar/crowd.ts
- เสียง UFO, ลำแสง, วาล์ว, น้ำพุ่ง, กระดิ่งโรงเรียน และดนตรีปิดท้าย เป็นเสียงสังเคราะห์เฉพาะโปรเจกต์
- ใช้เสียงฝน น้ำกระเซ็น และบรรยากาศฝูงชนจากคลังเสียงที่มีอยู่ในสตูดิโอ

การเรนเดอร์
1. ติดตั้ง Node.js, npm, Python และ FFmpeg
2. เปิดเทอร์มินัลในโฟลเดอร์ blocky-studio
3. รัน npm install
4. รันคำสั่ง:
   npx remotion render src/index.ts Final out/yawns-turn-you-into-zombies.mp4 --props=projects/yawns-turn-you-into-zombies/final.json --gl=angle --browser-executable=/usr/bin/chromium --crf=16 --concurrency=1 --timeout=180000

ความยาวเสียงพากย์: 172.278 วินาที
ความยาวภาพรวมช่วงท้าย: 173.333 วินาที (มีภาพค้างท้ายแบบไม่มีเสียงประมาณ 1.07 วินาที)
ขนาดวิดีโอ: 720 x 960, 30 fps

หมายเหตุ: final.json และไฟล์เสียงผสมถูกสร้างแล้วในชุดโปรเจกต์นี้ แต่การเรนเดอร์ MP4 ยังไม่ได้เริ่ม


ดู RENDER_DIAGNOSIS_TH.md สำหรับผลตรวจ การแก้ source และข้อจำกัดของการติดตั้งในสภาพแวดล้อมที่ใช้ตรวจครั้งนี้


อัปเดตภาพ: ดู VISUAL_UPGRADE_TH.md สำหรับรายละเอียดการเพิ่มแสง เงา บรรยากาศ รายละเอียดฉาก และระบบหลบ/เว้นระยะของ NPC โดยคงไทม์ไลน์เดิมทุกเฟรม

อัปเดตภาพขั้นสูง: ดู ULTIMATE-DETAIL-UPGRADE-TH.md สำหรับการเพิ่มเท็กซ์เจอร์และรายละเอียดเมือง/ถนน/โรงเรียน/ห้องเรียน/ห้องนอน/หอถังน้ำ โดยยืนยันว่า final.json เดิมไม่ถูกแก้ไขและความยาววิดีโอยังคง 173.33 วินาที
