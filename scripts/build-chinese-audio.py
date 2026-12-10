#!/usr/bin/env python3
"""Build a same-origin emergency audio bank from public, bundled course material.
No learner data is read, and no text is sent to a synthesis service.
The fallback voice is eSpeak NG Mandarin, not a human recording.
"""
import argparse
import concurrent.futures
import json
import re
import shutil
import subprocess
import unicodedata
from pathlib import Path

HAN = r"\u3400-\u9fff"
HAS_HAN = re.compile("[" + HAN + "]")
CHINESE = re.compile(r"[" + HAN + r"，。！？；：、…“”‘’《》（）·,.!?;: 0-9\-]+")
def norm(s):
    return unicodedata.normalize("NFC", s).strip()
def key(s):
    n = 0xcbf29ce484222325
    for b in norm(s).encode("utf-8"):
        n = ((n ^ b) * 0x100000001b3) & 0xffffffffffffffff
    return f"{n:016x}"
def add(texts, value):
    if not isinstance(value, str):
        return
    value = norm(value)
    if not HAS_HAN.search(value):
        return
    if len(value) <= 140 and not re.search(r"[A-Za-zА-Яа-яЁё]", value):
        texts.add(value)
    for match in CHINESE.finditer(value):
        phrase = norm(match.group())
        if HAS_HAN.search(phrase) and len(phrase) <= 140:
            texts.add(phrase)
            for c in phrase:
                if HAS_HAN.fullmatch(c):
                    texts.add(c)

def visit(texts, obj):
    if isinstance(obj, dict):
        for v in obj.values():
            visit(texts, v)
    elif isinstance(obj, list):
        for v in obj:
            visit(texts, v)
    elif isinstance(obj, str):
        add(texts, obj)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=Path("chinese"))
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    args.output.mkdir(parents=True, exist_ok=True)
    texts = set()
    for phrase in ["你好", "你好，欢迎学习中文！", "中国", "谢谢"]:
        add(texts, phrase)
    for path in sorted((args.source / "data").glob("*.json")):
        if path.name.startswith(("character-components", "context-glossary")):
            continue
        visit(texts, json.loads(path.read_text(encoding="utf-8")))
    # Public embedded italki vocabulary and curated game dialogue.
    for path in [args.source / "index.html", *sorted((args.source / "js").glob("*.js"))]:
        if path.name in {"offline-bundle.js", "speech-engine.js"}:
            continue
        raw = path.read_text(encoding="utf-8")
        for match in CHINESE.finditer(raw):
            add(texts, match.group())
    words = sorted(texts, key=lambda x: (len(x), x))
    binary = shutil.which("espeak-ng") or shutil.which("espeak")
    if not binary or not shutil.which("ffmpeg"):
        raise RuntimeError("Missing Mandarin fallback synthesizer or MP3 encoder")
    voice = "cmn" if binary.endswith("espeak-ng") else "zh"
    def build(text):
        name = key(text) + ".mp3"
        cached = args.cache / name
        if not cached.exists() or cached.stat().st_size < 200:
            temp = cached.with_suffix(".tmp.mp3")
            try:
                wav = subprocess.run([binary, "-v", voice, "-s", "145", "--stdout", text],
                    stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=True, timeout=30).stdout
                subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "wav", "-i", "pipe:0",
                    "-ac", "1", "-ar", "22050", "-b:a", "32k", str(temp)],
                    input=wav, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, check=True, timeout=30)
                temp.replace(cached)
            except Exception:
                temp.unlink(missing_ok=True)
                return None
        shutil.copyfile(cached, args.output / name)
        return key(text)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        keys = [v for v in pool.map(build, words) if v]
    if key("你好") not in keys:
        raise RuntimeError("Fallback audio sample could not be generated")
    (args.output / "manifest.json").write_text(json.dumps({"voice":"eSpeak NG Mandarin", "keys":keys}), encoding="utf-8")
    print(f"Built {len(keys)} of {len(words)} Chinese audio clips.")
if __name__ == "__main__":
    main()
