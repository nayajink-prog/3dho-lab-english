# 3dho-lab-english 작업 규칙

## 상시 규칙 (모든 화면, 12/14 차장님 지시)
- **상단·하단 메뉴는 항상 고정**: header는 `position:sticky` + `top:env(safe-area-inset-top)`, 하단 고정 요소는 `bottom`에 `env(safe-area-inset-bottom)`을 더한다. 메뉴가 본문을 가리지 않게 한다.
- **확대·축소 막기**: viewport에 `maximum-scale=1,user-scalable=no`, `html,body{touch-action:pan-x pan-y}`, 버튼·링크·입력칸 `touch-action:manipulation`(더블탭 확대 방지), iOS `gesturestart/gesturechange/gestureend`와 `touchmove`(scale≠1)는 `preventDefault`.
- **확대 대신 앱 안 「글자 크기」 3단**: 작게 0.9 / 보통 1 / 크게 1.15. localStorage `eng-fs`(s·m·l)에 저장하고, `--zoom`을 `main`에만 적용한다(`main{zoom:var(--zoom)}`). 메뉴는 크기가 바뀌지 않는다. index.html과 write.html이 같은 키를 쓴다.
- **입력칸 글자 16px 이상**(iOS 입력 시 자동 확대 방지): `main` 안 입력칸은 `calc(16px / var(--zoom))` 이상.
- 글자 최소 11px, 배경 대비 4.5:1 이상.

## 공통 원칙
- 공개 저장소다. 아이 이름·점수·평가 결과는 커밋하지 않는다. 학습 기록은 기기 localStorage에만 둔다.
- 화면에 버전을 표시하고, 수정할 때마다 코드 안 버전 값과 화면 표시를 같이 올린다(write.html `VER`, index.html 메뉴의 Rev).
- 수정한 파일이 캐시 목록에 있으면 `sw.js`의 캐시 이름(`eng-v날짜시각`)을 올린다.

## 음성 파일
- `voice/<키>.mp3`(여자 Kira), `voice/m/<키>.mp3`(남자). 키는 문장 공백을 정리한 뒤 FNV-1a 32비트 해시를 36진수로 바꾼 값(`vkey`)이다. 각 폴더의 `index.json`에 키가 있어야 재생하고, 없으면 기기 음성으로 읽는다.
- 생성 절차·검수·비용은 `.claude/skills/gemini-tts/SKILL.md`를 따른다.

## write.html 기록 형식 (수학 앱 「오늘 할 일」이 같은 오리진에서 읽음)
- localStorage `eng-write` v2: `{ v:2, log:{ 'YYYY-MM-DD': {date, day, status:'partial'|'done', at} }, days:{ n:'YYYY-MM-DD' }, wrong:{ 문장id:횟수 } }`
- 형식을 바꾸면 v를 올리고 개발실에 먼저 알린다.

## write.html 코스 구조
- 1단계 Day 1~8(GROUPS, 표현 4개 × 10문장), 2단계 Day 9~43(WEEKS, 7주 × 5일 × 5문장). Day 번호는 DAYS 배열 순서다.
- 주 4일 + 복습 1일로 바꿀 때: WEEKS의 해당 날을 `{ t: '복습', tip: '...', review: true, s: [] }`로 바꾸면 그 주 다른 날 문장 5개로 복습한다. 문장 id(`M주-날-번호`)는 그대로라 오답 기록이 유지된다.
- 듣고 고르기 오답 보기는 주별 `traps`(문법 함정) → 공통 `TRAPS` → 단어 순서 바꾸기 순으로 만든다.

## 앱 구성 (12/14 차장님 확정, 아빠 영어 플랜 Rev1.0)
- `index.html` = 3Dho LAB English v2.x (앱 이름은 「3Dho LAB English」 그대로. 「아빠 영어」는 플랜 이름일 뿐 화면에 쓰지 않는다): 홈 「오늘 20분」(아침 단어 10분 + 저녁 활동 10분, 일요일 휴식), 단어 800(복습 1·3·7·14일, 하루 새 단어 8개, 이사 기간 7/8~8/11은 복습만), 여행 상황 12(4/1~10/20, 상황당 2주, 이사 기간은 멈춤, 10/21부터 섞어 복습), 그림책(8/12부터 화·목·토, 15권), 진도·월말 시험(25일부터, 그래프·녹음 비교), 시작 진단(12/18부터), 2단계 여행 상황 4/1부터.
- 기록: localStorage `dad-eng` v1(단어 상자·일별 완료·역할극 횟수·진단·월말 시험·그림책 읽은 날 books), 녹음은 IndexedDB `dad-eng-rec`(차장님 코드로 연결된 폰은 v2.11부터 드라이브 비공개 폴더 「3Dho English 녹음」에도 올린다. 학생 목소리는 올리지 않는다). 모두 저장소에 넣지 않는다.
- 회화 칸(v2.7, 12/31 차장님 승인): 1/5~3/31 화·목·토 저녁 10분, `TALKS` 4상황을 2주씩(3월은 섞어서). Gemini 앱에서 같은 대화 두 번 + 고친 문장 2개. 기록 `dad-eng`의 `talks`(날짜별)·`ttests`(회화 시험). 방법이 바뀌면 `viewTalk` 가운데 칸만 바꾼다. 회화 시험 `TTESTS`: 1/4, 이후 3/1·3/29(2/20까지 추가). 판정 기준은 1/4보다 해낸 일 +2, 60초 단어 +20%. 점검 `node tools/talk_test.js`. 단어 → 문장 → 회화 순서는 구성 원리일 뿐 효과가 증명됐다고 쓰지 않는다.
- `mid.html` = 학생용 「오늘 10분」(v1.1, 1/2 시작. 첫날 1/2(토)는 단어 고르기만, 1/4부터 전체): 앞 단어(아는 단어 고르기 하루 80 → 새 단어 8+복습 → 금 확인 10문제), 뒤 월·수 이야기, 화·목 `write.html?from=mid#d9~43`, 금 장면 말하기. 토·일 쉼. 단어 목록 `mid-words.json`([["영어","뜻"],…])이 없으면 단어 칸을 감춘다. 기록 `eng-mid` v1. 끝낸 날은 `eng-write` log에도 남긴다(이야기·장면 날은 day가 빈 값, 단어가 남으면 partial). 점검 `node tools/mid_test.js`.
- 말하기 안내(v2.8, 1/2 차장님 요청): `listen()`이 아이폰에서 끝 신호가 안 와도 스스로 끝내고(말 없이 9초, 말한 뒤 2.5초) 못 들은 까닭을 `WHY`로 보여 준다. `speakBox`는 다르게 들린 단어와 안 들린 단어를 나눠 보여 준다. 점검 `node tools/speech_test.js`
- 발음 확인(v2.9 발음 점수 → v2.10에서 점수를 빼고 단어별 연습으로, 1/2 차장님 승인, 시험용): 자기소개 화면에서만. 안내에는 반드시 바로 누를 단추를 붙인다. `pron/2.1.1/`은 Pronunciada(Apache-2.0) 원본 그대로, `pron/worker.mjs`가 폰 안에서 채점한다. 녹음은 저장·전송하지 않고 통과·기록에 쓰지 않는다. 문장을 바꾸면 `pron/targets.json`을 파이썬 `pronunciada.core.phones_for(문장,'en')`으로 다시 만든다. 점검 `node tools/pron_test.js`
- 자동 백업(v2.6, `sync.js` + `sheet/Code.gs`): 공부한 기록(`dad-eng`·`eng-write`·`eng-mid`·`eng-v1`)을 개인 구글 시트에 저장하고 새 폰에서 되살린다. 웹앱 주소와 열쇠를 묶은 연결 코드는 폰 localStorage `eng-sync`와 시트에만 둔다(저장소 금지). 기록 키를 새로 만들면 `sync.js`의 DATA·MAIN·collect에 넣는다. 고치면 `node tools/sync_test.js`로 확인한다. 차장님 순서표는 `sheet/guide.html`. 녹음은 서버만 준비됨(앱은 1/22).
- 날짜 점검: `index.html?selftest&date=2027-01-05` (selftest는 모든 화면 오류·가로 넘침 점검, date는 그날로 가정).
- `biz.html` = 기존 업무 영어 앱(Rev 1.4, 630문장)을 '비즈니스 자료'로 보관. `write.html` = 아이 문장 쓰기.

## 개발 도구 (12/17 개발실, 팀 설치분에서 가져옴)
- 커밋 검사 훅 `.claude/hooks/guard_commit.py` Rev1.0: 커밋에 휴대폰·주민번호·Gmail·API 키·Apps Script/시트 주소·카드번호 형식이나 xlsx·csv·pdf가 새로 들어가면 막는다. 이름은 저장소에 적지 않고 환경 변수 FAMILY_GUARD_WORDS로만. 끄기 = `.claude/settings.json` hooks 삭제.
- 스킬 `diagnosing-bugs`(원인 모를 오류: 재현 명령 → 가설 3~5개 → 하나씩), `prototype`(화면 A/B안을 버릴 코드로 먼저 보여 주기). MIT, mattpocock/skills 61703f8.
- 에이전트 `blind-reviewer`: 내기 전에 결과물 경로와 원래 요청 한 줄만 주고 맥락 없이 다시 보게 한다.

## 맥락 없는 검토 (2026-12-21 차장님 지시, 상시)
- 개발실에 병합을 요청하거나 차장님께 보고하기 전에 반드시 `blind-reviewer` 에이전트로 검토한다. 대상: 아이·보호자가 읽는 글(공지·팝업·changelog·안내·개념 카드·문제 문장 표본), 새 화면(스크린샷 경로), 계획·보고 문서.
- 넘기는 것은 결과물 경로(파일·스크린샷)와 원래 요청 한 줄뿐이다. 결론·의도·지난 대화는 주지 않는다.
- 보고에 "검토자 지적 N건 → 반영 N / 미반영 N(이유) · 점수 ○/50"을 적는다. 심각도 높음이 남아 있으면 병합을 요청하지 않는다.
- 코드가 맞는지는 회귀 테스트가, 처음 보는 사람 눈은 검토자가 본다. 글·화면 변화가 없는 내부 수정만 생략할 수 있고, 생략했다고 적는다.

## 모델 사용 (2026-12-23 차장님 지시, 상시)
- 세션 본체는 Opus 5.6으로 통일한다.
- 일을 맡길 때(서브에이전트·`blind-reviewer`·조사·검증 위임)는 Agent 호출에 `model: "sonnet"`(Sonnet 5.6)을 지정한다.
- 차장님이 특정 작업에 다른 모델을 지시하면 그 지시를 따른다.

## 통합 백업 (1/2 차장님 승인)
- `sync.js`는 수학 아이 앱(`m3dho-v1`, 학생 코드일 때만, 그림 갤러리 제외)과 투자자산운용사 앱(`window.SYNC_CFG`, 코드 `tus`)도 불러 쓴다. 고치면 세 앱을 함께 점검한다. 시트 스크립트(`Code.gs`)를 고치면 차장님이 다시 배포해야 한다.
