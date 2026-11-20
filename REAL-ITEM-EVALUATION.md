# 실제 물건 자동매칭 검증

공개된 실제 물건 사진 자료 COIL-20을 `.local/real-benchmark/coil20`에 추가했다. 실제 교내 분실·습득 정답 게시글은 아직 없다. 기존 시나리오 40쌍 및 초기 게시글의 출처 사진과 구분한다.

## 공개 실물 사진 자료

- 원본: Columbia University COIL-20, 실제 물건 20개 × 촬영 각도 72개 = 1,440장.
- `pairs.json`: 동일 물건 60쌍, 다른 물건 60쌍. 물건 번호가 같으면 동일 물건이라는 원본 정답을 사용한다.
- `scripts/prepare_real_benchmark.py`: 공식 자료 다운로드 및 원본 SHA-256 기록.
- `tests/eval_public_photos.py`: 현재 SigLIP2 모델로 사진 검색 평가. 정면 사진 20개를 후보로 두고 다른 각도 사진 60개에 대한 Top-1 검색 성능을 측정한다.
- 결과: `.local/real-benchmark/coil20/report.md`, 상세 결과 `results.json`.

```powershell
.venv/Scripts/python.exe tests/eval_public_photos.py
```

이 자료에는 실제 분실 날짜·장소·작성 글이 없다. 따라서 해당 정보를 만들어 실제 정답인 것처럼 자동매칭 전체 정확도를 계산하지 않는다. 공개 실물 사진 평가와 아래 실제 게시글 평가는 별도 경로로 유지한다. 운영 게시판에 1,440장을 올리지 않고 검증 자료 폴더에 보관한다.

## 실제 교내 게시글 자료

1. 서로 다른 실제 물건을 촬영해 분실·습득 글로 등록한다. 같은 물건은 촬영 각도와 설명을 다르게 작성한다. 비슷한 다른 물건도 포함한다.
2. 별도 사람이 물건의 실제 동일 여부를 확인한다. AI 점수를 보고 정답을 정하지 않는다.
3. `tests/real_items.template.json`을 복사하고 pairs에 `{"lostId": 123, "foundId": 124, "same": true, "evidence": "실물 고유 특징과 소유자 확인"}` 형식으로 입력한다. 숫자는 실제 등록된 글 번호로 교체하고 같은 물건과 다른 물건 사례를 모두 넣는다.
4. 기준 조정에 사용한 물건은 최종 검증에서 제외한다. 같은 물건이 여러 쌍에 반복되면 독립적인 사례가 아님을 밝힌다.
5. 관리자 계정은 환경변수 ADMIN_USER, ADMIN_PASSWORD로 전달하고 다음을 실행한다.

```powershell
.venv/Scripts/python.exe tests/eval_real_items.py 실제자료.json --validate-only
.venv/Scripts/python.exe tests/eval_real_items.py 실제자료.json --output .local/real-evaluation
```

정밀도·재현율·F1·정확도 및 TP/FP/FN/TN을 저장 기준과 알림 기준에서 각각 기록한다. 오매칭·누락 목록과 실행 당시 가중치·기준점수도 저장한다. 게시글·매칭 결과·운영 기준값을 변경하지 않는다. 결과에는 실제 게시글 번호와 정답 근거가 포함되므로 로컬에 보관한다.

사진 자체를 새로 평가하는 기능은 아니다. 현재 자동매칭 총점인 6항목을 실제 게시글로 검증한다. 실제 촬영 자료인지와 동일 물건 정답의 신뢰성은 자료 수집자가 확인해야 한다. 자료가 없거나 중복되거나 정답이 누락되면 실행을 거부하고, AI 장애 시 규칙 엔진만 평가했다고 표시한다.
