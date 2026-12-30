#!/usr/bin/env python3
"""TTS 음성 끝 잡음 정리 Rev1.0 (2026-12-30)

원인: Gemini TTS는 WAV(머리말 44바이트 + 소리 + 꼬리말 C2PA 약 7.7KB)를 주는데, 이를 raw PCM으로 통째로
변환해 끝 약 0.16초와 시작 1ms가 '지지직' 소리가 됐다. 새 음성은 stories_tts.mjs의 wavData()처럼 data 부분만
꺼내면 생기지 않는다. 이 도구는 원본을 지워 mp3만 남은 파일을 고칠 때만 쓴다.

하는 일 (mp3를 제자리에서 고친다)
  1) 끝: 뒤쪽 무음(0에 가까운 구간) 길이를 기억해 두고, 그 앞에서부터 20ms 창을 거꾸로 보며
     평균(치우침)이 RMS의 25% 이상이고 RMS가 2000 이상인 창을 잡음으로 보고 잘라 낸다(끝에서 60ms 안의 잡음을 찾을 때까지 반복).
  2) 시작: 처음 3ms의 최대값이 3~30ms 구간 RMS의 8배와 3000을 넘으면 처음 3ms를 잘라 낸다.
  3) 시작 5ms 페이드인, 끝 15ms 페이드아웃, 원래 있던 뒤쪽 무음 길이만큼 다시 붙인다.
  4) mp3 24kHz 모노로 다시 저장(비트레이트는 --kbps, 기본 64).

사용: python3 tools/fix_tts_noise.py [--dry] [--kbps 64] 파일.mp3 ...
  --dry  고치지 않고 잡음이 있는 파일과 잘라 낼 길이만 출력
"""
import math, struct, subprocess, sys

SR = 24000


def decode(f):
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return list(struct.unpack('<%dh' % (len(b) // 2), b))


def encode(x, f, kbps):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-ar', str(SR), '-ac', '1', '-b:a', f'{kbps}k', f],
                   input=struct.pack('<%dh' % len(x), *x), check=True)


def stats(s):
    n = len(s) or 1
    return sum(s) / n, math.sqrt(sum(v * v for v in s) / n)


def noisy_at(x, i, win):
    if i - win < 0:
        return False
    m, r = stats(x[i - win:i])
    return r >= 2000 and abs(m) / r >= 0.25


def analyse(x):
    """(앞에서 자를 샘플 수, 자를 위치, 뒤 무음 샘플 수, 잘라 낸 잡음 샘플 수)
    잡음은 20ms 창에서 평균(치우침)/RMS ≥ 0.25, RMS ≥ 2000 (말소리 20ms 창은 0.18을 넘지 않음, 실측).
    잡음 덩어리는 사이에 짧은 틈이 있어 60ms까지 건너뛰며 찾는다."""
    end = len(x)
    while end > 0 and abs(x[end - 1]) <= 64:  # 뒤쪽 무음(패드)
        end -= 1
    tail_sil = len(x) - end
    win = SR * 20 // 1000
    cut = end
    while True:  # 자를 위치 앞 60ms 안에 잡음 창이 있으면 거기까지 자르고 다시 본다
        k = next((j for j in range(3) if noisy_at(x, cut - j * win, win)), None)
        if k is None:
            break
        cut -= (k + 1) * win
    if cut != end and cut - win > 0:  # 잡음과 맞닿은 경계 창
        m, r = stats(x[cut - win:cut])
        if r >= 2000 and abs(m) / r >= 0.1:
            cut -= win
    head = 0
    if len(x) > SR * 0.03:
        pk = max(abs(v) for v in x[:SR * 3 // 1000])
        _, r = stats(x[SR * 3 // 1000:SR * 30 // 1000])
        if pk > 3000 and pk > 8 * r:  # 3000 미만은 말소리 첫머리라 그대로 둔다
            head = SR * 3 // 1000
    return head, cut, tail_sil, end - cut


def fix(x):
    head, cut, tail_sil, _ = analyse(x)
    y = x[head:cut]
    fi, fo = SR * 5 // 1000, SR * 15 // 1000
    for i in range(min(fi, len(y))):
        y[i] = int(y[i] * i / fi)
    for i in range(min(fo, len(y))):
        y[-1 - i] = int(y[-1 - i] * i / fo)
    return y + [0] * tail_sil


def main(argv):
    dry, kbps, files = False, 64, []
    it = iter(argv)
    for a in it:
        if a == '--dry': dry = True
        elif a == '--kbps': kbps = int(next(it))
        else: files.append(a)
    noisy = 0
    for f in files:
        x = decode(f)
        head, cut, tail_sil, burst = analyse(x)
        if burst or head:
            noisy += 1
            print(f'{f}: 끝 잡음 {burst * 1000 // SR}ms, 앞 {head * 1000 // SR}ms 잘라 냄' + (' (dry)' if dry else ''))
        if not dry and (burst or head):
            encode(fix(x), f, kbps)  # 잡음이 있는 파일만 다시 저장
    print(f'잡음 있음 {noisy} / {len(files)}' + (' · 고치지 않음(dry)' if dry else ' · 그 파일만 잘라 내고 페이드 처리'))


if __name__ == '__main__':
    main(sys.argv[1:])
