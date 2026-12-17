# รายงานตรวจสอบและแก้ปัญหา Render

โปรเจกต์: Yawns Turn You Into Zombies
วันที่ตรวจ: 16 ธันวาคม 2026

## ผลการตรวจโปรเจกต์
- final.json, story.json, cast.json, words.json และ sounds.json อ่านเป็น JSON ได้ถูกต้อง
- final.json มี 36 ช็อต, 30 fps, 720 x 960 px รวม 5,200 เฟรม (173.33 วินาที)
- `captions` ว่าง (`[]`) จึงไม่มีคำบรรยายบนหน้าจอ
- เสียงพากย์ MP3 ยาวประมาณ 172.278 วินาที
- ไฟล์เสียงผสม `public/audio/yawns_turn_you_into_zombies_mix.wav` อยู่ครบ
- จุดวางเสียง 64 จุด มีไฟล์เอฟเฟกต์รองรับใน `sfx/`
- ชื่อฉาก, look, VFX, ตัวละคร, animation clips และ expression ที่ถูกเรียกจาก final.json ตรวจพบใน registry/source
- import ภายใน `src/` ที่เป็น relative path ตรวจพบครบ

## แพตช์ที่ทำ
ไฟล์ `src/engine/sets/index.ts` เรียก `buildChakkaratSchool()` แต่ไม่ได้ import ฟังก์ชันนั้นไว้ ทำให้เป็นข้อผิดพลาด compile-time ที่แน่นอนเมื่อ dependencies พร้อมใช้งาน

เพิ่มบรรทัดนี้แล้ว:

```ts
import { buildChakkaratSchool } from "./chakkaratSchool";
```

## สาเหตุที่ยัง Render ไม่ได้ในเครื่องนี้
1. `node_modules/` ไม่มีอยู่ จึงยังไม่มี React, Remotion, Three.js และ Zod
2. `npm install --no-audit --no-fund` เริ่มติดตั้งแต่ registry ตอบ DNS error `EAI_AGAIN` สำหรับ `registry.npmjs.org` และคำสั่งหมดเวลา
3. registry สำรองที่ทดสอบ (`registry.npmmirror.com`, `registry.yarnpkg.com`) และ CDN (`unpkg.com`) ก็ resolve DNS ไม่ได้
4. การลอง `npm exec --offline -- remotion render ...` หยุดด้วย `ENOTCACHED` เพราะไม่มีแพ็กเกจ Remotion ใน npm cache
5. `tsc --noEmit` จึงฟ้องว่าไม่พบโมดูล `react`, `remotion`, `three` และ `zod`; หลังติดตั้ง dependencies ต้องรัน typecheck ซ้ำอีกครั้ง

## สิ่งที่ตรวจพบใน runtime นี้
- Node.js v22.16.0
- npm 10.9.2
- FFmpeg 7.1.5
- Chromium 144.0.7559.96 ที่ `/usr/bin/chromium`

## คำสั่ง Render เมื่อ npm registry ใช้งานได้
รันจากโฟลเดอร์ `blocky-studio`:

```bash
npm install --no-audit --no-fund
npm rebuild esbuild
npx tsc --noEmit
npx remotion render src/index.ts Final out/yawns-turn-you-into-zombies.mp4 --props=projects/yawns-turn-you-into-zombies/final.json --gl=angle --browser-executable=/usr/bin/chromium --crf=16 --concurrency=1 --timeout=180000
```

หาก `npm install` แจ้งว่า install script ของ esbuild ไม่ทำงาน ให้ทำตามคำแนะนำใน `references/troubleshooting.md` และอนุมัติ/rebuild esbuild ก่อน Render

ตัวเลือก `--browser-executable` ใช้ระบุ Chromium ที่ติดตั้งอยู่แล้วได้ แทนการให้ Remotion ดาวน์โหลด browser เพิ่ม แต่ยังต้องติดตั้งแพ็กเกจ Remotion และ dependencies ของโปรเจกต์ให้สำเร็จก่อน

## ผลการ Render
**ยังไม่มี MP4 ถูกสร้าง** การเรียก Remotion CLI ไม่สามารถเริ่มได้เพราะไม่มี CLI package และไม่สามารถดาวน์โหลด dependencies ผ่าน DNS ได้ จึงไม่อ้างว่าได้ Render สำเร็จ
