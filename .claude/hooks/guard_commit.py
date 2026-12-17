# -*- coding: utf-8 -*-
"""가족 앱 커밋 검사 훅 Rev1.0 (2026-12-17)

Claude Code PreToolUse 훅(Bash). Claude가 `git commit`을 하려 할 때만 동작한다.
이번 커밋에 새로 들어가는 줄과 파일에서 개인정보·비밀키·결과물을 찾으면 커밋을 막는다
(exit 2 → Claude에게 사유 전달).
- 회사 판(core-automation tools/hooks/guard_commit.py Rev1.1)을 가족 앱용으로 줄인 것.
- 외부 전송 없음, 파일 수정 없음. git 읽기 명령과 파일 읽기만. 표준 라이브러리만.
- 이름 같은 단어는 저장소에 적지 않는다. 필요하면 환경 변수 FAMILY_GUARD_WORDS(쉼표 구분)에
  넣으면 그 단어도 막는다 (저장소 밖 설정).
- 끄는 법: .claude/settings.json 의 hooks 항목을 지운다.
"""
import json
import os
import re
import subprocess
import sys

VERSION = "Rev1.0"

BLOCK_EXT = (".xlsx", ".xls", ".xlsm", ".csv", ".tsv", ".pdf", ".docx", ".doc", ".hwp", ".hwpx",
             ".pptx", ".zip", ".7z", ".rar", ".m4a", ".mov", ".heic")
BLOCK_PATH = (re.compile(r"(^|/)\.env($|\.)"), re.compile(r"\.(pem|key|p12|pfx)$"),
              re.compile(r"(^|/)\.secrets/"), re.compile(r"(^|/)\.handoff/"))
PATTERNS = [
    ("주민등록번호", re.compile(r"(?<!\d)\d{6}[- ]?[1-4]\d{6}(?!\d)")),
    ("휴대폰 번호", re.compile(r"(?<![\d.])01[016789][-. ]?\d{3,4}[-. ]?\d{4}(?![\d.])")),
    ("Gmail 주소", re.compile(r"[A-Za-z0-9._%+-]+@gmail\.com", re.I)),
    ("Google API 키", re.compile(r"AIza[0-9A-Za-z_\-]{35}")),
    ("OpenAI·Anthropic 키", re.compile(r"\bsk-(?:ant-)?[A-Za-z0-9_\-]{20,}")),
    ("GitHub 토큰", re.compile(r"\b(?:ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{20,}")),
    ("Apps Script 주소", re.compile(r"script\.google\.com/macros/s/[A-Za-z0-9_\-]{20,}")),
    ("구글 시트 주소", re.compile(r"docs\.google\.com/spreadsheets/d/[A-Za-z0-9_\-]{20,}")),
    ("계좌·카드번호 형식", re.compile(r"(?<!\d)\d{4}[- ]\d{4}[- ]\d{4}[- ]\d{4}(?!\d)")),
]

# 예문용 가짜 번호(010-1234-5678, 010-0000-0000)는 통과
SAMPLE = re.compile(r"01[016789][-. ]?(1234[-. ]?5678|0000[-. ]?0000)")


def git(args):
    try:
        return subprocess.run(["git"] + args, capture_output=True, text=True,
                              encoding="utf-8", errors="replace", timeout=10).stdout
    except Exception:
        return ""


def added_lines(diff):
    out, cur = [], ""
    for ln in diff.splitlines():
        if ln.startswith("+++ "):
            cur = ln[6:] if ln.startswith("+++ b/") else ln[4:]
        elif ln.startswith("+") and not ln.startswith("+++"):
            out.append((cur, ln[1:]))
    return out


def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0
    cmd = (data.get("tool_input") or {}).get("command") or ""
    if not re.search(r"\bgit\b[^;&|]*\bcommit\b", cmd):
        return 0
    if data.get("cwd"):
        try:
            os.chdir(data["cwd"])
        except Exception:
            pass
    m = re.search(r"\bcd\s+([^\s;&|]+)", cmd)
    if m:
        try:
            os.chdir(os.path.expanduser(m.group(1).strip("'\"")))
        except Exception:
            pass

    adds_all = bool(re.search(r"git\s+add\s+(-A|--all|\.)(\s|$)", cmd)) or bool(
        re.search(r"git\s+commit\b[^;&|]*\s-(a|[a-z]*a[a-z]*)\b", cmd))
    files = set(f for f in git(["diff", "--cached", "--name-only"]).splitlines() if f)
    lines = added_lines(git(["diff", "--cached", "-U0", "--no-color"]))
    if adds_all:
        files |= set(f for f in git(["diff", "--name-only"]).splitlines() if f)
        lines += added_lines(git(["diff", "-U0", "--no-color"]))
        for f in git(["ls-files", "--others", "--exclude-standard"]).splitlines():
            if not f:
                continue
            files.add(f)
            try:
                with open(f, encoding="utf-8", errors="ignore") as fh:
                    lines += [(f, x) for x in fh.read(2_000_000).splitlines()]
            except Exception:
                pass

    words = [w.strip() for w in os.environ.get("FAMILY_GUARD_WORDS", "").split(",") if w.strip()]
    problems = []
    for f in sorted(files):
        low = f.lower()
        if low.endswith(BLOCK_EXT):
            problems.append(f"{f}: 결과물·자료 파일은 커밋하지 않음")
        elif any(p.search(f) for p in BLOCK_PATH):
            problems.append(f"{f}: 비밀·인계 파일")
    for f, text in lines:
        text = SAMPLE.sub("", text)
        for name, pat in PATTERNS:
            if pat.search(text):
                problems.append(f"{f}: {name} 형식이 있음")
        for w in words:
            if w in text:
                problems.append(f"{f}: 막기로 한 단어가 있음")
    if problems:
        uniq = list(dict.fromkeys(problems))[:15]
        sys.stderr.write(f"[가족 앱 커밋 검사 {VERSION}] 커밋을 막았습니다.\n- " + "\n- ".join(uniq) +
                         "\n개인정보·키·결과물을 빼고 다시 커밋하세요. 오탐이면 차장님께 확인 후 진행.\n")
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
