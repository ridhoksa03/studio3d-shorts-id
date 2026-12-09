---
name: studio3d-shorts-id
description: >-
  Skill Antigravity lengkap untuk membuat video animasi 3D vertikal 1080x1920 60fps
  Bahasa Indonesia (YouTube Shorts, TikTok, Facebook/Instagram Reels) dengan alur
  BYO-VO ElevenLabs: saat dijalankan, AI menawarkan pilihan topik viral -> user
  klik/pilih -> AI memberi naskah full Bahasa Indonesia siap paste ke ElevenLabs ->
  user kirim file VO (.mp3/.wav) -> AI otomatis ekstrak lip-sync 60fps, merakit scene
  3D penuh (pilih Photoreal CC0 3D V11.2 MakeHuman+PolyHaven PBR atau Toon-3D
  Cel-Shaded), audit visual 20-shot + 0.000mm IK, render 60fps GPU CFR, dan Auto-QA
  100/100.
---

# Studio 3D Shorts ID — Skill Lengkap Antigravity (BYO-VO ElevenLabs)

Skill ini menggabungkan **engine 3D kelas studio** (**Photoreal CC0 3D V11.2 `real3d_v11_lib.mjs`** + **Toon-3D Cel-Shaded `toon3d_v6_lib.mjs`**) dengan alur **Bahasa Indonesia BYO-VO ElevenLabs** — user tidak perlu membeli/memasang API key TTS apa pun!

## Alur Interaktif Wajib (Ikuti Urutan Ini Saat Skill Dijalankan!)

### Langkah 1 — Tawarkan Pilihan Topik & Gaya 3D (Gunakan `ask_question`)
Saat user menjalankan skill ini (misal: `"buat video 3d"`, `"gas bikin shorts"`, atau `"mulai"`), **WAJIB** tampilkan pilihan interaktif:
1. **Pilih Gaya 3D:**
   - **Photoreal CC0 3D V11.2** (`real3d_v11_lib.mjs`: kepala manusia MakeHuman `hm08` 12 morph ekspresi FACS, tekstur PBR Poly Haven + langit 2K, tangan 5-jari, `0.000mm` IK)
   - **Toon-3D Cel-Shaded** (`toon3d_v6_lib.mjs`: gaya kartun 3D cerah dengan *comic outline* tajam, `0.000mm` IK)
2. **Pilih Topik Viral Indonesia** (atau topik kustom dari user):
   - *Tali Sepatu Nyangkut di Eskalator? Jangan Ditarik!*
   - *Terjebak Pasir Hisap? Film Bohong — Kamu Sebenarnya Mengapung!*
   - *Mobil Jatuh ke Sungai? Jangan Buka Pintu — Lakukan Ini!*
   - *Wajan Minyak Terbakar? Jangan Siram Air!*
   - *Kabel Listrik Jatuh Menimpa Mobil? Jangan Langsung Turun!*

### Langkah 2 — Berikan Naskah Full Siap Copy-Paste ke ElevenLabs
Begitu user memilih topik:
1. Susun **naskah Bahasa Indonesia full** berdurasi natural **`62–66 detik`** (~155–180 kata, 16–20 *beat* visual cepat, gaya **V12.5 Visual-First**: Hook detik ke-1 → Open-Loop misteri detik ke-6 → 3 kesalahan fatal fisik → Fakta Fisika 3D Split-Screen → 3 Langkah Selamat → Twist & Loop mulus, **TANPA tulisan `"EPISODE"`**).
2. Tampilkan naskah full dalam **1 blok teks bersih** agar user tinggal **Copy → Paste ke ElevenLabs** (`Eleven Multilingual v2` / `Eleven Flash v2.5`), lalu minta user:
   > *"Silakan paste naskah di atas ke ElevenLabs, download file `.mp3` atau `.wav`-nya, lalu kirim/upload file VO-nya ke chat ini — langsung kita render jadi video 3D 60fps!"*
3. Simpan juga `script.json` (`segments: [{shot, text, speaker}]`) di folder episode agar siap diproses begitu VO masuk.

### Langkah 3 — Proses VO User (`vo_to_timeline_id.py`)
Begitu user mengirim file audio `.mp3` / `.wav` dari ElevenLabs:
```powershell
python scripts/vo_to_timeline_id.py --vo "<PATH_VO_USER>" --script "<EP_DIR>/script.json" --outdir "<EP_DIR>" --fps 60
```
Script ini otomatis menghasilkan:
- `<EP_DIR>/audio_master.wav` (`48 kHz` stereo, `-14.0 LUFS`, True Peak `<= -2.0 dBTP`)
- `<EP_DIR>/timeline.json` (timing per shot + subtitle karaoke Bahasa Indonesia + `lip_sync` 60fps akurat dari amplitudo suara asli!)

### Langkah 4 — Rakit Scene 3D Full-Quality + Audit Visual + Render 60fps + Auto-QA
1. **Setup Engine (sekali saja di PC baru):**
   - Pasang `three` & `playwright` Chromium di folder `engine/` + salin semua file dari `scripts/`.
   - Jika memilih **Photoreal CC0 3D V11.2**, jalankan sekali:
     ```powershell
     python scripts/fetch_cc0_assets_v11.py engine/assets_cc0
     python -W ignore::DeprecationWarning scripts/compile_cc0_heads_v11.py engine/assets_cc0
     ```
2. **Buat Scene 3D Khusus Topik** (`engine/scene_ep.html`) memakai `real3d_v11_lib.mjs` (atau `toon3d_v6_lib.mjs`) + `examples/scene_v12_5_reference_ep16.html` sebagai acuan arsitektur:
   - Lingkungan 3D penuh (bukan background polos!), prop 3D multi-bagian, cap besar `❌` / `✅` / `?`, subtitle karaoke Bahasa Indonesia di dalam **Golden Safe Zone (`x:70..860, y:270..1360`)**, **nol tulisan `"EPISODE"`**.
3. **Audit Wajib Sebelum Render:**
   - `python scripts/audit_helper.py checkjs engine/scene_ep.html`
   - `node engine/audit_v7_bughunter.mjs` → cek `all_20_shots.png` & `0.000mm` IK!
4. **Render 1080×1920 @ 60fps CFR GPU:**
   ```powershell
   node engine/render_3d.mjs --root engine --scene scene_ep.html --duration <DUR> --fps 60 --backend auto --workers 2 --preset medium --crf 18 --audio "<EP_DIR>/audio_master.wav" --raw-audio --out "<EP_DIR>/video_3d_id_60fps.mp4"
   ```
5. **Auto-QA `100/100`:**
   ```powershell
   python scripts/qa_fb_reels.py "<EP_DIR>/video_3d_id_60fps.mp4" --outdir "<EP_DIR>/qa_final" --target-fps 60 --min-dur 45 --max-dur 68
   ```
   *(Jika True Peak kena WARN, jalankan `python scripts/fix_tp.py` untuk remux lossless 4 detik.)*
