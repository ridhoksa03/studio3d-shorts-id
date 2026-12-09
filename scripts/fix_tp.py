import json, os, re, shutil, subprocess, sys
from pathlib import Path

ep = Path(sys.argv[1])
num = sys.argv[2]
mp4 = ep / f"fb_reel_danielgomezz_ep{num}_60fps.mp4"
tmp = ep / f"fb_reel_ep{num}_tpfix.mp4"
wav = ep / f"audio_ep{num}_master.wav"
lim = ep / f"audio_ep{num}_lim.wav"
wav2 = ep / f"audio_ep{num}_master_tp.wav"
ff = shutil.which("ffmpeg") or str(Path(os.environ["LOCALAPPDATA"]) / "Microsoft/WinGet/Links/ffmpeg.exe")
if not Path(ff).is_file():
    for hit in sorted((Path(os.environ["LOCALAPPDATA"]) / "Microsoft/WinGet/Packages").glob("Gyan.FFmpeg*/**/bin/ffmpeg.exe"), reverse=True):
        ff = str(hit); break

subprocess.run([ff, "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav),
                "-af", "alimiter=limit=0.79:attack=0.5:release=35:level=disabled",
                "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(lim)], check=True)
p1 = subprocess.run([ff, "-hide_banner", "-i", str(lim),
                     "-af", "loudnorm=I=-14.0:TP=-2.2:LRA=11:print_format=json", "-f", "null", "-"],
                    stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
ln = json.loads(re.findall(r'\{[^{}]*"input_i"[^{}]*\}', p1.stderr, re.DOTALL)[-1])
af2 = (f"loudnorm=I=-14.0:TP=-2.2:LRA=11:measured_I={ln['input_i']}:measured_TP={ln['input_tp']}:"
       f"measured_LRA={ln['input_lra']}:measured_thresh={ln['input_thresh']}:offset={ln['target_offset']}:"
       f"linear=true,alimiter=limit=0.80:attack=0.5:release=25:level=disabled")
subprocess.run([ff, "-hide_banner", "-loglevel", "error", "-y", "-i", str(lim),
                "-af", af2, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(wav2)], check=True)
subprocess.run([ff, "-hide_banner", "-loglevel", "error", "-y", "-i", str(mp4), "-i", str(wav2),
                "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
                "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
                "-movflags", "+faststart", "-shortest", str(tmp)], check=True)
os.replace(tmp, mp4); os.replace(wav2, wav)
if lim.exists(): lim.unlink()
print(f"REMUX_OK EP={num} SIZE_MB={mp4.stat().st_size / 1048576:.2f}")
