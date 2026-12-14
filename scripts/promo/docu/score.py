#!/usr/bin/env python3
"""生成微纪录片用的原创氛围音床（无版权风险，不依赖外部曲库）。

用法：
  python3 scripts/promo/docu/score.py 70 out.wav [--key d]

设计：低频持续音（drone）+ 心跳式低脉冲 + 极轻的空气噪声 + 稀疏的四音动机。
所有声音由正弦/噪声合成，可商用、可循环；音量压得很低，只做旁白底垫。
"""
import argparse
import math
import wave

import numpy as np

SR = 44100

# 以 D 小调为基调；不同集数可以换 key，保持系列感但避免每集一模一样。
KEYS = {
    'd': (73.42, 110.00, 146.83, [293.66, 349.23, 440.00, 523.25]),
    'c': (65.41, 98.00, 130.81, [261.63, 311.13, 392.00, 466.16]),
    'e': (82.41, 123.47, 164.81, [329.63, 392.00, 493.88, 587.33]),
    'g': (98.00, 146.83, 196.00, [392.00, 466.16, 587.33, 698.46]),
}


def env_ad(n, attack, decay, sr=SR):
    a = max(1, int(attack * sr))
    d = max(1, int(decay * sr))
    e = np.zeros(n)
    e[: min(a, n)] = np.linspace(0, 1, min(a, n))
    start = min(a, n)
    end = min(a + d, n)
    if end > start:
        e[start:end] = np.exp(-4.5 * np.linspace(0, 1, end - start))
    return e


def tone(freq, dur, attack=0.02, decay=None, harmonics=(1.0, 0.28, 0.10)):
    n = int(dur * SR)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for i, amp in enumerate(harmonics):
        sig += amp * np.sin(2 * math.pi * freq * (i + 1) * t)
    if decay is None:
        decay = dur
    return sig * env_ad(n, attack, decay)


def lowpass_noise(n, cutoff=600):
    noise = np.random.default_rng(7).normal(0, 1, n)
    spec = np.fft.rfft(noise)
    freqs = np.fft.rfftfreq(n, 1 / SR)
    spec *= 1 / (1 + (freqs / cutoff) ** 2)
    out = np.fft.irfft(spec, n)
    return out / (np.max(np.abs(out)) + 1e-9)


def reverb(x, delays=(0.11, 0.19, 0.31), gains=(0.32, 0.22, 0.13)):
    y = x.copy()
    for d, g in zip(delays, gains):
        di = int(d * SR)
        if di >= len(x):
            continue
        tail = np.zeros_like(x)
        tail[di:] = x[:-di] * g
        y += tail
    return y


def build(duration, key='d'):
    n = int(duration * SR)
    t = np.arange(n) / SR
    root, fifth, octave, notes = KEYS[key]

    # 1. 低频持续音：三组微微失谐的正弦，慢速起伏
    drone = np.zeros(n)
    for freq, amp, lfo in ((root, 0.55, 0.041), (fifth, 0.30, 0.033), (octave, 0.18, 0.027)):
        for detune in (-0.12, 0.12):
            drone += amp * 0.5 * np.sin(2 * math.pi * (freq + detune) * t)
        drone *= 1 + 0.18 * np.sin(2 * math.pi * lfo * t)
    drone *= 0.20

    # 2. 心跳式低脉冲：每 3.2 秒一次，给画面一个稳定的呼吸
    pulse = np.zeros(n)
    beat = 3.2
    pos = 0.8
    while pos < duration:
        dur = 0.55
        seg = tone(48.0, dur, attack=0.008, decay=0.5, harmonics=(1.0, 0.12))
        start = int(pos * SR)
        end = min(n, start + len(seg))
        pulse[start:end] += seg[: end - start] * 0.35
        pos += beat
    pulse *= 0.55

    # 3. 空气感：极轻的低通噪声，随乐句缓慢涨落
    air = lowpass_noise(n, 700)
    air *= 0.035 * (0.55 + 0.45 * np.sin(2 * math.pi * 0.012 * t + 0.7))

    # 4. 稀疏动机：每 12 秒一句四音，长衰减 + 简易混响
    motif = np.zeros(n)
    phrase = 12.0
    start = 2.5
    while start < duration - 2:
        for i, freq in enumerate(notes):
            note = tone(freq, 4.2, attack=0.5, decay=3.8, harmonics=(1.0, 0.18, 0.06))
            at = int((start + i * 1.55) * SR)
            end = min(n, at + len(note))
            if at < n:
                motif[at:end] += note[: end - at] * (0.16 if i < 3 else 0.20)
        start += phrase
    motif = reverb(motif)
    motif *= 0.5

    # 5. 立体声：左右做轻微相位/延迟差，中间留空给旁白
    left = drone * 1.0 + pulse * 1.0 + air * 0.9 + motif * 0.85
    right = np.roll(drone, 37) * 0.95 + pulse * 0.95 + air * 1.1 + np.roll(motif, 53) * 0.9
    stereo = np.stack([left, right], axis=1)

    # 6. 首尾淡入淡出，避免爆音
    fade_in = min(int(3.5 * SR), n // 4)
    fade_out = min(int(5.0 * SR), n // 4)
    stereo[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
    stereo[-fade_out:] *= np.linspace(1, 0, fade_out)[:, None]

    # 7. 归一化到较低电平，混音时再抬
    peak = np.max(np.abs(stereo)) + 1e-9
    stereo = np.tanh(stereo / peak * 1.15) / np.tanh(1.15) * 0.32
    return stereo


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('duration', type=float)
    parser.add_argument('output')
    parser.add_argument('--key', default='d', choices=sorted(KEYS))
    args = parser.parse_args()

    audio = build(args.duration, args.key)
    pcm = (np.clip(audio, -1, 1) * 32767).astype('<i2')
    with wave.open(args.output, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f'✅ {args.output} {args.duration:.1f}s key={args.key}')


if __name__ == '__main__':
    main()
