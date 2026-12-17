# ชุดเท็กซ์เจอร์ธรรมชาติและวัสดุ PBR

ไฟล์ภาพ JPEG ขนาด 1024×1024 แบบ tileable สำหรับใช้งานจริงในฉาก Three.js

- road_asphalt: ผิวถนนแห้ง
- wet_asphalt: ผิวถนนเปียกและแอ่งน้ำ
- wet_concrete: คอนกรีตเปียก
- grass: หญ้าและสนาม
- tree_bark: เปลือกไม้
- foliage: ใบไม้/พุ่มไม้
- water: normal และ roughness สำหรับผิวน้ำ

ไฟล์ *_basecolor ใช้ sRGB ส่วน *_normal และ *_roughness ใช้ linear space
สร้างซ้ำได้ด้วย `python scripts/generate_environment_pbr.py`
