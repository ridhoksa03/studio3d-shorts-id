"""
vo_to_timeline_id.py — Konversi VO ElevenLabs (.mp3 / .wav) milik user menjadi:
  1. audio_master.wav (48kHz stereo, -14.0 LUFS, True Peak <= -2.0 dBTP)
  2. timeline.json (timing per babak + word-level karaoke + 60fps float lip_sync)
Tanpa butuh API key TTS apa pun (100% BYO-VO ElevenLabs)!

Usage:
  python scripts/vo_to_timeline_id.py --vo path/to/vo.mp3 --script path/to/script.json --outdir path/to/ep_dir --fps 60
"""
import argparse, json, os, re, shutil, struct, subprocess, sys
from pathlib import Path


def find_bin(name: str) -> str:
    found = shutil.which(name)
    if found:
        return found
    if os.name == "nt":
        winget = Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft/WinGet/Links" / f"{name}.exe"
        if winget.is_file():
            return str(winget)
    return name


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--vo", required=True, help="File audio VO dari ElevenLabs (.mp3 / .wav)")
    ap.add_argument("--script", required=True, help="File JSON berisi daftar segments [{shot, text, speaker?}]")
    ap.add_argument("--outdir", required=True, help="Folder output episode")
    ap.add_argument("--fps", type=int, default=60)
    args = ap.parse_args()

    ff = find_bin("ffmpeg")
    fp = find_bin("ffprobe")
    outdir = Path(args.outdir)
    outdir.mkdir(parents=True, exist_ok=True)

    lim_wav = outdir / "_tmp_lim.wav"
    master_wav = outdir / "audio_master.wav"

    # 1. Pre-limit + 2-pass loudnorm (-14.0 LUFS, TP=-2.2 dBTP)
    subprocess.run([
        ff, "-hide_banner", "-loglevel", "error", "-y", "-i", args.vo,
        "-af", "alimiter=limit=0.79:attack=0.5:release=35:level=disabled",
        "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(lim_wav)
    ], check=True)

    p1 = subprocess.run([
        ff, "-hide_banner", "-i", str(lim_wav),
        "-af", "loudnorm=I=-14.0:TP=-2.2:LRA=11:print_format=json", "-f", "null", "-"
    ], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
    ln = json.loads(re.findall(r'\{[^{}]*"input_i"[^{}]*\}', p1.stderr, re.DOTALL)[-1])

    af2 = (
        f"loudnorm=I=-14.0:TP=-2.2:LRA=11:measured_I={ln['input_i']}:measured_TP={ln['input_tp']}:"
        f"measured_LRA={ln['input_lra']}:measured_thresh={ln['input_thresh']}:offset={ln['target_offset']}:"
        f"linear=true,alimiter=limit=0.80:attack=0.5:release=25:level=disabled"
    )
    subprocess.run([
        ff, "-hide_banner", "-loglevel", "error", "-y", "-i", str(lim_wav),
        "-af", af2, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(master_wav)
    ], check=True)
    if lim_wav.exists():
        lim_wav.unlink()

    # 2. Exact duration
    dur = float(subprocess.check_output([
        fp, "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", str(master_wav)
    ], text=True).strip())

    # 3. Extract 60fps smooth RMS lip_sync floats [0.0 .. 1.0]
    pcm = subprocess.check_output([
        ff, "-hide_banner", "-loglevel", "error", "-i", str(master_wav),
        "-ac", "1", "-ar", "16000", "-f", "s16le", "pipe:1"
    ])
    total_samples = len(pcm) // 2
    samples = struct.unpack(f"<{total_samples}h", pcm[:total_samples * 2])
    total_frames = max(1, int(dur * args.fps) + 1)
    spf = max(1, 16000 // args.fps)
    raw_rms = []
    for f in range(total_frames):
        s0 = f * spf
        s1 = min(total_samples, s0 + spf)
        if s1 <= s0:
            raw_rms.append(0.0)
            continue
        sq = sum((samples[i] / 32768.0) ** 2 for i in range(s0, s1))
        raw_rms.append((sq / (s1 - s0)) ** 0.5)
    mx = max(raw_rms) if raw_rms else 1e-6
    lip_sync, prev = [], 0.0
    for r in raw_rms:
        v = min(1.0, (r / max(mx * 0.65, 1e-6)) ** 0.78)
        prev = prev * 0.45 + v * 0.55
        lip_sync.append(round(prev, 3))

    # 4. Build proportional timeline + 3-word karaoke chunks
    spec = json.loads(Path(args.script).read_text(encoding="utf-8"))
    segs = spec["segments"] if isinstance(spec, dict) else spec
    counts = [max(1, len(s["text"].split())) for s in segs]
    tot_w = sum(counts)
    cur = 0.0
    timeline, chunks = [], []
    for i, seg in enumerate(segs):
        sdur = max(0.4, dur - cur) if i == len(segs) - 1 else (counts[i] / tot_w) * dur
        start, end = round(cur, 3), round(cur + sdur, 3)
        speaker = seg.get("speaker", "narrator")
        timeline.append({
            "shot": seg["shot"],
            "speaker": speaker,
            "start": start,
            "end": end,
            "duration": round(sdur, 3),
            "text": seg["text"]
        })
        words = seg["text"].split()
        wd = sdur / max(1, len(words))
        for wi in range(0, len(words), 3):
            sl = words[wi:wi + 3]
            cs, ce = start + wi * wd, start + (wi + len(sl)) * wd
            chunks.append({
                "s": round(cs, 3),
                "e": round(ce, 3),
                "speaker": speaker,
                "words": [
                    {"w": w, "s": round(cs + j * wd, 3), "e": round(cs + (j + 1) * wd, 3)}
                    for j, w in enumerate(sl)
                ]
            })
        cur += sdur

    out_tl = outdir / "timeline.json"
    out_tl.write_text(json.dumps({
        "duration": round(dur, 3),
        "fps": args.fps,
        "timeline": timeline,
        "chunks": chunks,
        "lip_sync": lip_sync
    }, ensure_ascii=False), encoding="utf-8")

    print(f"VO_READY duration={dur:.3f}s frames={len(lip_sync)} segments={len(timeline)} -> {out_tl}")


if __name__ == "__main__":
    main()
