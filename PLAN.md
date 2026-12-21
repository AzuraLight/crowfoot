# Crowfoot — ERD from SQL 계획

기존 Midnight ERD(`/Users/codnut/Desktop/dev/mini/midnight-erd`)를 복사하지 않고 처음부터 새로 짠다. 기존 소스는 동작을 참고하는 데만 쓴다.

## 0. 주의 사항

금지
- 오버엔지니어링 금지
- 슬롭코드 작성 금지

## 1. 확정 사항

| 항목 | 값 | 근거 |
|---|---|---|
| 표시 이름 | `Crowfoot — ERD from SQL` | `util/ERD-RENEWAL.md` 1장 |
| 패키지 이름 | `crowfoot` | 같은 곳 |
| publisher | `AzuraLight` | 같은 곳 |
| 시작 버전 | `1.0.0` | 같은 곳 |
| 저장소 | `AzuraLight/crowfoot` (2026-12-21 기준 비어 있음) | `gh repo view` 결과 |
| 커밋 | 리뉴얼을 다 끝낸 뒤 마켓 공개와 함께 첫 커밋 | 사용자 지시 (2026-12-18) |
| 지원 DB | MySQL, MariaDB, PostgreSQL, Oracle, SQLite, SQL Server | 사용자 지시 |
| 웹뷰 빌드 | 번들러(`esbuild`)를 개발 의존성으로 사용 | 사용자 결정 (2026-12-21) |
| 런타임 의존성 | 없음 | 기존 방식 유지 |

## 2. 기능 범위

기존 기능(Midnight ERD README):
- DDL 파싱
- 계층 자동 배치
- crow's-foot 표기
- 마우스를 올린 테이블 강조
- 검색과 포커스
- 배치 위치 저장
- PNG / SVG / Markdown 내보내기
- 접두사별 헤더 색상
- 영어·한국어

리뉴얼 추가(`util/ERD-RENEWAL.md` 3장):
- 파서 테스트
- 6개 DB 지원
- 입력 중 실시간 갱신
- `.sql` 파일 탐색 10개 제한 해제
- 다이어그램 색을 VS Code 테마에 맞춤
- 새 이름에 맞춘 설명 문구, 아이콘, CHANGELOG

## 3. 폴더 구조

```
crowfoot/
├─ package.json · tsconfig.json · package.nls(.ko).json · l10n/
├─ src/                    확장 쪽 (Node, vscode API)
│  ├─ extension.ts         활성화, 명령 등록만
│  ├─ panel.ts             웹뷰 패널 수명주기, 메시지, 배치 저장, 실시간 갱신
│  ├─ source.ts            열 .sql 문서 고르기
│  ├─ exporter.ts          PNG·SVG·MD 파일 저장
│  └─ parser/              vscode에 의존하지 않는 순수 모듈
│     ├─ model.ts          Schema · Table · Column · Ref 타입
│     ├─ scanner.ts        주석·문자열 건너뛰기, 식별자 읽기
│     └─ parse.ts          SQL 텍스트 → Schema
├─ webview/                웹뷰 쪽 (esbuild로 번들)
│  ├─ main.ts              메시지 수신, 계산·그리기 연결
│  ├─ diagram/             화면에 의존하지 않는 계산 (루트 tsconfig에 DOM 없이 포함해 강제)
│  │  ├─ layout.ts         계층 자동 배치
│  │  ├─ metrics.ts        표 상자 치수, 행 위치
│  │  ├─ route.ts          표를 피하는 꺾인 직선 경로
│  │  ├─ nudge.ts          포개진 선분 벌리기
│  │  ├─ cardinality.ts    관계 끝 종류(여럿·하나·없을 수 있음)
│  │  └─ colors.ts         이름 접두사별 머리글 색
│  └─ render/              SVG 그리기
│     ├─ svg.ts            요소 생성 도우미
│     ├─ tables.ts         표 그리기, 글자 폭 측정
│     └─ edges.ts          관계선과 crow's-foot 표시
├─ media/                  style.css, 아이콘, 번들 결과
├─ docs/reference/         libavoid 원본 (동작 참고용, LGPL — 코드 옮기지 않음, 배포 제외)
└─ test/                   parser/, diagram/ 테스트
```

## 4. 데이터 흐름

```
.sql 문서 ─(변경/저장)→ panel.ts ─→ parser.parse() ─→ Schema
                                                   │ postMessage
                                                   ▼
                              webview: layout → render → interact
                                                   │ postMessage
             globalState ←─ saveLayout / clearLayout ┘
             exporter    ←─ export(png|svg|md)
```

## 5. 설계 원칙

- 파서는 하나다. DB 종류를 판별하지 않고 Dialect 설정도 두지 않는다. 6개 DB 표기를 모두 받아들인다.
- 파서는 ERD에 필요한 것만 뽑는다: 표, 컬럼(이름·타입·NULL 허용), PK, FK, 코멘트. 나머지 문장과 속성은 건너뛴다.
- 기능을 넣기 전에 "이걸 빼면 ERD 그림이나 내보낸 결과가 달라지는가"를 묻는다. 달라지지 않으면 넣지 않는다.
- 공식 문서에 나온 문법이라는 것은 지원할 이유가 아니다.
- 파서는 vscode에 의존하지 않아 Node만으로 테스트한다.
- 확장 쪽은 문서 고르기, 파싱 결과 보내기, 파일 저장만 한다. 그리기와 조작은 웹뷰가 한다.

## 6. 파서가 읽는 것

목적은 ERD를 그리는 것이다. 먼저 ERD에 필요한 것을 정하고, 공식 문서는 그 표기를 확인하는 데만 쓴다. 아래에 없는 것은 건너뛴다.

| ERD에 필요한 것 | 읽을 표기 |
|---|---|
| 표 이름 | `CREATE TABLE [IF NOT EXISTS] 이름 (`. 이름은 `` `a` `` `"a"` `[a]` 또는 따옴표 없이. `schema.table`처럼 점으로 이어지면 마지막 부분을 표 이름으로 쓴다 |
| 컬럼 이름·타입 | 컬럼 이름 뒤부터 첫 제약 키워드 앞까지를 타입으로 그대로 보존(`double precision`, `int[]` 등) |
| NULL 허용 | 컬럼 뒤 `NOT NULL` 유무 |
| PK | 컬럼 뒤 `PRIMARY KEY`, 표 제약 `PRIMARY KEY (cols)` |
| FK | 컬럼 뒤 `REFERENCES t [(cols)]`, 표 제약 `FOREIGN KEY (cols) REFERENCES t [(cols)]`, `ALTER TABLE … ADD … FOREIGN KEY (cols) REFERENCES t [(cols)]`. 참조 컬럼을 생략하면 상대 표의 PK |
| 코멘트 (툴팁·MD) | `COMMENT 'x'` (MySQL·MariaDB 컬럼·표), `COMMENT ON TABLE/COLUMN … IS 'x'` (PostgreSQL·Oracle) |

파싱을 깨뜨리지 않기 위해 건너뛰는 것:
- 주석: `--`부터 줄 끝까지, `/*`부터 처음 나오는 `*/`까지
- 문자열: `'…'`, 안의 따옴표는 `''`

넣지 않는 것 (ERD 그림이 달라지지 않거나, 드문 경우를 위해 복잡해지는 것):
- 문자열 안 역슬래시 이스케이프
- 블록 주석 중첩
- `#` 줄 주석
- SQL Server `sp_addextendedproperty` 코멘트
- DB 판별, DB별 설정

## 7. 순서

1. 프로젝트 뼈대: `package.json`, `tsconfig`, esbuild 설정, 빈 명령 (완료)
2. 파서와 테스트
3. 웹뷰: 배치 → 그리기 → 조작 → 내보내기
4. 실시간 갱신(지연 시간은 이때 정함), 탐색 제한 해제(상한은 이때 정함), 테마 색
5. 문구·아이콘·CHANGELOG, 배포, 기존 확장 지원 종료
