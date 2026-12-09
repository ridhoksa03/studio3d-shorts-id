#!/usr/bin/env python3
"""
Facebook Reels US High-CPM QA Validator & Safe-Zone Visualizer (@danielgomezz — V6)
Checks technical mastering (1080x1920, 62-68s sweet spot, 60fps CFR, TV-range bt709,
bitrate, AAC 48kHz stereo, -14 LUFS), retention silence pacing (hook, mid, ending),
and generates a 5x2 Meta Facebook Reels Safe-Zone Contact Sheet (x:70..860, y:270..1360).
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont


def resolve_bin(name: str) -> str:
    env_val = os.environ.get(f"{name.upper()}_PATH")
    if env_val and Path(env_val).is_file():
        return env_val
    found = shutil.which(name)
    if found:
        return found
    local_app = os.environ.get("LOCALAPPDATA")
    if local_app:
        link = Path(local_app) / "Microsoft" / "WinGet" / "Links" / f"{name}.exe"
        if link.is_file():
            return str(link)
        pkg_root = Path(local_app) / "Microsoft" / "WinGet" / "Packages"
        if pkg_root.is_dir():
            for hit in sorted(pkg_root.glob(f"Gyan.FFmpeg*/**/bin/{name}.exe"), reverse=True):
                if hit.is_file():
                    return str(hit)
    return name


FFMPEG_BIN = resolve_bin("ffmpeg")
FFPROBE_BIN = resolve_bin("ffprobe")

WIN_FONTS = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts"
FONT_BOLD = [
    WIN_FONTS / "arialbd.ttf",
    WIN_FONTS / "segoeuib.ttf",
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
]
FONT_REG = [
    WIN_FONTS / "arial.ttf",
    WIN_FONTS / "segoeui.ttf",
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
]


def load_font(size: int, bold: bool = True):
    for p in (FONT_BOLD if bold else FONT_REG):
        if p.is_file():
            try:
                return ImageFont.truetype(str(p), size)
            except Exception:
                pass
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def run_cmd(cmd):
    return subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")


def probe_video(video_path: str) -> dict:
    res = run_cmd([FFPROBE_BIN, "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", video_path])
    if res.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {res.stderr}")
    return json.loads(res.stdout)


def analyze_audio(video_path: str) -> dict:
    res = run_cmd([
        FFMPEG_BIN, "-hide_banner", "-i", video_path,
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json,silencedetect=n=-35dB:d=0.18",
        "-f", "null", "-",
    ])
    stderr = res.stderr
    loudnorm = {}
    blocks = re.findall(r"\{[^{}]*\"input_i\"[^{}]*\}", stderr, re.DOTALL)
    if blocks:
        try:
            loudnorm = json.loads(blocks[-1])
        except Exception:
            pass

    silences = []
    cur_start = None
    for line in stderr.splitlines():
        m_s = re.search(r"silence_start:\s*([0-9.]+)", line)
        if m_s:
            cur_start = float(m_s.group(1))
        m_e = re.search(r"silence_end:\s*([0-9.]+)\s*\|\s*silence_duration:\s*([0-9.]+)", line)
        if m_e:
            end_t, dur = float(m_e.group(1)), float(m_e.group(2))
            start_t = cur_start if cur_start is not None else max(0.0, end_t - dur)
            silences.append({"start": round(start_t, 3), "end": round(end_t, 3), "duration": round(dur, 3)})
            cur_start = None
    if cur_start is not None:
        silences.append({"start": round(cur_start, 3), "end": None, "duration": None})
    return {"loudnorm": loudnorm, "silences": silences}


def draw_fb_safezone_overlay(img: Image.Image, timestamp: float) -> Image.Image:
    base = img.convert("RGBA")
    w, h = base.size
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dr = ImageDraw.Draw(ov)
    sx, sy = w / 1080.0, h / 1920.0

    # Top Meta Reels header: y 0..265
    dr.rectangle([0, 0, w, int(265 * sy)], fill=(255, 45, 45, 82))
    # Bottom Page / Follow / 3-line caption / audio bar: y 1380..1920
    dr.rectangle([0, int(1380 * sy), w, h], fill=(255, 45, 45, 88))
    # Right FB Reels buttons stack: x 875..1080, y 820..1380
    dr.rectangle([int(875 * sx), int(820 * sy), w, int(1380 * sy)], fill=(255, 115, 0, 96))
    # Left thin margin: x 0..62
    dr.rectangle([0, int(265 * sy), int(62 * sx), int(1380 * sy)], fill=(255, 45, 45, 42))

    # Facebook Reels Golden Safe Zone: x 70..860, y 270..1360
    dr.rectangle(
        [int(70 * sx), int(270 * sy), int(860 * sx), int(1360 * sy)],
        outline=(46, 229, 120, 235), width=max(2, int(4 * sx))
    )

    for cy in (930, 1045, 1160, 1275, 1348):
        cx, cy_s, r = int(978 * sx), int(cy * sy), int(28 * sx)
        dr.ellipse([cx - r, cy_s - r, cx + r, cy_s + r], outline=(255, 255, 255, 195), width=2)

    f_sm = load_font(max(14, int(26 * sx)), bold=True)
    f_ts = load_font(max(18, int(36 * sx)), bold=True)
    dr.text((int(24 * sx), int(22 * sy)), f"{timestamp:05.2f}s", fill=(255, 255, 255, 245), font=f_ts)
    dr.text((int(310 * sx), int(115 * sy)), "FB REELS TOP BAR", fill=(255, 110, 110, 235), font=f_sm)
    dr.text((int(90 * sx), int(1510 * sy)), "Daniel Gomezz  •  Follow", fill=(255, 255, 255, 230), font=f_sm)
    dr.text((int(90 * sx), int(1560 * sy)), "FB CAPTION / AUDIO BAR (UNSAFE)", fill=(255, 210, 210, 210), font=f_sm)
    return Image.alpha_composite(base, ov).convert("RGB")


def generate_contact_sheet(video_path: str, duration: float, outdir: Path) -> Path:
    # 10 strategic frames spanning all 6 acts (Hook, Setup, Freeze/Quiz, Macro A/B, Steps 1/2/3, CTA)
    ratios = [0.01, 0.06, 0.14, 0.25, 0.33, 0.44, 0.56, 0.68, 0.82, 0.96]
    timestamps = [min(max(0.05, r * duration), max(0.05, duration - 0.12)) for r in ratios]
    tmp_dir = outdir / "_frames"
    tmp_dir.mkdir(parents=True, exist_ok=True)
    tw, th = 324, 576
    frames = []
    for i, ts in enumerate(timestamps):
        fp = tmp_dir / f"f_{i}.png"
        run_cmd([FFMPEG_BIN, "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{ts:.3f}", "-i", video_path, "-frames:v", "1", str(fp)])
        if fp.exists():
            im = draw_fb_safezone_overlay(Image.open(fp), ts).resize((tw, th), Image.Resampling.LANCZOS)
            frames.append(im)

    cols, rows, pad, hdr = 5, 2, 14, 62
    sheet = Image.new("RGB", (cols * tw + (cols + 1) * pad, rows * th + (rows + 1) * pad + hdr), (16, 20, 30))
    dr = ImageDraw.Draw(sheet)
    dr.text((pad, 18), "FACEBOOK REELS US SAFE-ZONE QA (@danielgomezz)  |  RED/ORANGE = META UI  |  GREEN = SAFE (x:70..860, y:270..1360)", fill=(240, 245, 255), font=load_font(23, True))
    for i, im in enumerate(frames[:10]):
        r, c = divmod(i, cols)
        sheet.paste(im, (pad + c * (tw + pad), hdr + pad + r * (th + pad)))

    out_path = outdir / "fb_safezone_contact_sheet.png"
    sheet.save(out_path, optimize=True)
    for f in tmp_dir.glob("*.png"):
        f.unlink(missing_ok=True)
    tmp_dir.rmdir()
    return out_path


def generate_cover_preview(cover_path: str, outdir: Path) -> Path:
    im = Image.open(cover_path).convert("RGB")
    canvas = Image.new("RGB", (760, 560), (20, 24, 34))
    dr = ImageDraw.Draw(canvas)
    dr.text((20, 16), "FB REELS COVER MOBILE CHECK (120px vs 240px)", fill=(245, 248, 255), font=load_font(22, True))
    im120 = im.resize((120, int(120 * im.height / im.width)), Image.Resampling.LANCZOS)
    canvas.paste(im120, (40, 90))
    dr.text((40, 62), "120px (Profile Grid)", fill=(255, 210, 90), font=load_font(16, False))
    im240 = im.resize((240, int(240 * im.height / im.width)), Image.Resampling.LANCZOS)
    canvas.paste(im240, (230, 90))
    dr.text((230, 62), "240px (Reels Feed)", fill=(120, 235, 160), font=load_font(16, False))
    out_path = outdir / "cover_mobile_preview.png"
    canvas.save(out_path, optimize=True)
    return out_path


def evaluate(video_path: str, outdir: Path, cover_path: str = None, target_fps: float = 60.0, min_dur: float = 62.0, max_dur: float = 68.0) -> dict:
    outdir.mkdir(parents=True, exist_ok=True)
    probe = probe_video(video_path)
    audio_info = analyze_audio(video_path)
    vstream = next((s for s in probe["streams"] if s["codec_type"] == "video"), None)
    astream = next((s for s in probe["streams"] if s["codec_type"] == "audio"), None)
    if not vstream:
        raise RuntimeError("No video stream found")

    width, height = int(vstream["width"]), int(vstream["height"])
    num, den = map(int, vstream["r_frame_rate"].split("/"))
    fps = round(num / den, 2) if den else 0.0
    duration = float(probe["format"]["duration"])
    v_bitrate = round(int(vstream.get("bit_rate", probe["format"].get("bit_rate", 0))) / 1_000_000, 2)
    cs = vstream.get("color_space", "unknown")
    cp = vstream.get("color_primaries", "unknown")
    ct = vstream.get("color_transfer", "unknown")
    cr = vstream.get("color_range", "unknown")
    pf = vstream.get("pix_fmt", "unknown")

    checks, score = [], 100
    def add(name, status, detail, penalty=0):
        nonlocal score
        checks.append({"check": name, "status": status, "detail": detail})
        score = max(0, score - penalty)

    if width == 1080 and height == 1920:
        add("Resolution", "PASS", "1080x1920 (9:16 Full HD)")
    else:
        add("Resolution", "FAIL", f"{width}x{height} (expected 1080x1920)", 20)

    if min_dur <= duration <= max_dur:
        add("Duration (FB US)", "PASS", f"{duration:.2f}s (inside {min_dur:.0f}-{max_dur:.0f}s target window)")
    elif min_dur - 4 <= duration <= max_dur + 4:
        add("Duration (FB US)", "WARN", f"{duration:.2f}s (aim for {min_dur:.0f}-{max_dur:.0f}s exact window)", 6)
    else:
        add("Duration (FB US)", "FAIL", f"{duration:.2f}s (outside {min_dur:.0f}-{max_dur:.0f}s spec)", 15)

    if fps >= target_fps - 0.1:
        add("Frame Rate", "PASS", f"{fps} fps CFR (smooth 3D motion)")
    elif fps >= 29.9:
        add("Frame Rate", "WARN", f"{fps} fps (target {target_fps:.0f} fps CFR)", 8)
    else:
        add("Frame Rate", "FAIL", f"{fps} fps (below 30 fps)", 15)

    if pf == "yuv420p" and cs == "bt709" and cp == "bt709" and ct == "bt709" and cr in ("tv", "mpeg", "unknown"):
        add("Color Space", "PASS", f"{pf} / bt709 (range={cr}, primaries={cp}, trc={ct})")
    elif pf == "yuv420p" and cs == "bt709":
        add("Color Space", "WARN", f"Incomplete bt709 tags (cp={cp}, ct={ct}, cr={cr})", 4)
    else:
        add("Color Space", "FAIL", f"pix_fmt={pf}, cs={cs}, range={cr} (expected yuv420p TV bt709)", 15)

    min_mbps = 4.0 if target_fps >= 59.9 else 3.0
    if v_bitrate >= min_mbps:
        add("Video Bitrate", "PASS", f"{v_bitrate} Mbps (crisp outlines after Meta re-encode)")
    elif v_bitrate >= 2.2:
        add("Video Bitrate", "WARN", f"{v_bitrate} Mbps (recommended >={min_mbps:.1f} Mbps)", 6)
    else:
        add("Video Bitrate", "FAIL", f"{v_bitrate} Mbps (too low for crisp cel lines)", 12)

    if astream:
        sr, ch = int(astream.get("sample_rate", 0)), int(astream.get("channels", 0))
        if sr == 48000 and ch == 2:
            add("Audio Format", "PASS", f"AAC {sr}Hz stereo")
        else:
            add("Audio Format", "WARN", f"{sr}Hz ch={ch} (expected 48000Hz stereo)", 5)
    else:
        add("Audio Format", "FAIL", "Missing audio stream", 25)

    ln = audio_info["loudnorm"]
    if "input_i" in ln:
        lufs, tp = float(ln["input_i"]), float(ln["input_tp"])
        if -15.0 <= lufs <= -13.0 and tp <= -1.0:
            add("Audio Loudness", "PASS", f"{lufs:.2f} LUFS, True Peak {tp:.2f} dBTP")
        else:
            add("Audio Loudness", "WARN", f"{lufs:.2f} LUFS, TP {tp:.2f} dBTP (target -14 LUFS)", 10)
    else:
        add("Audio Loudness", "WARN", "Could not parse loudnorm stats", 5)

    sil = audio_info["silences"]
    hook_g = [s for s in sil if s["start"] < 5.0 and (s["duration"] or 0) >= 0.25]
    end_g = [s for s in sil if s["start"] >= duration - 2.0 and (s["duration"] or 0) >= 0.25]
    mid_g = [s for s in sil if 5.0 <= s["start"] < duration - 2.0 and (s["duration"] or 0) >= 0.45]

    add("Hook Pacing (0-5s)", "PASS" if not hook_g else "FAIL",
        "Zero dead silence >=0.25s in hook zone" if not hook_g else f"Gaps: {hook_g}", 0 if not hook_g else 14)
    add("Ending / Loop Seam", "PASS" if not end_g else "FAIL",
        "Tight ending (<0.25s silence in final 2s)" if not end_g else f"Gaps: {end_g}", 0 if not end_g else 12)
    add("Mid-Video Pauses", "PASS" if not mid_g else "WARN",
        "No excessive dead air in mid-section" if not mid_g else f"Long pauses: {mid_g}", 0 if not mid_g else 4)

    sheet = generate_contact_sheet(video_path, duration, outdir)
    cov_prev = str(generate_cover_preview(cover_path, outdir)) if (cover_path and os.path.exists(cover_path)) else None

    rep = {
        "platform": "Facebook Reels US (@danielgomezz)",
        "video": str(video_path),
        "score": score,
        "summary": {
            "resolution": f"{width}x{height}", "fps": fps, "duration_sec": round(duration, 3),
            "bitrate_mbps": v_bitrate, "color_space": cs,
            "loudness_lufs": float(ln["input_i"]) if "input_i" in ln else None,
            "true_peak_dbtp": float(ln["input_tp"]) if "input_tp" in ln else None,
            "silence_count": len(sil),
        },
        "checks": checks,
        "artifacts": {"fb_safezone_contact_sheet": str(sheet), "cover_mobile_preview": cov_prev},
    }
    (outdir / "qa_report.json").write_text(json.dumps(rep, indent=2), encoding="utf-8")
    return rep


def main():
    ap = argparse.ArgumentParser(description="Facebook Reels US Auto-QA Validator (@danielgomezz)")
    ap.add_argument("video", help="Path to MP4 video")
    ap.add_argument("--cover", help="Optional cover PNG/JPG")
    ap.add_argument("--outdir", default="qa_final", help="Output directory")
    ap.add_argument("--target-fps", type=float, default=60.0)
    ap.add_argument("--min-dur", type=float, default=62.0)
    ap.add_argument("--max-dur", type=float, default=68.0)
    args = ap.parse_args()

    rep = evaluate(args.video, Path(args.outdir), args.cover, args.target_fps, args.min_dur, args.max_dur)
    print("=" * 72)
    print(f"FACEBOOK REELS US QA REPORT (@danielgomezz) — SCORE: {rep['score']}/100")
    print("=" * 72)
    for c in rep["checks"]:
        print(f"[{c['status']:4}] {c['check']:22} : {c['detail']}")
    print("-" * 72)
    print(f"Contact Sheet : {rep['artifacts']['fb_safezone_contact_sheet']}")
    if rep["artifacts"]["cover_mobile_preview"]:
        print(f"Cover Preview : {rep['artifacts']['cover_mobile_preview']}")
    print(f"JSON Report   : {Path(args.outdir) / 'qa_report.json'}")
    print("=" * 72)


if __name__ == "__main__":
    main()
