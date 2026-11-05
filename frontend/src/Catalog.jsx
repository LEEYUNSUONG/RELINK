import React, { useState, useEffect } from "react";
import {
  Search,
  Plus,
  ArrowUpRight,
  Bookmark,
  Users,
  Trophy,
  Tags,
  X,
} from "lucide-react";
const datasets = {
  market: [
    ["전공책, 다음 주인에게", "도서 · 교재", "12,000원", "C", "book"],
    [
      "필기부터 과제까지, 무선 키보드",
      "전자기기",
      "25,000원",
      "⌨",
      "keyboard",
    ],
    ["함께 공부할 때 좋은 스탠드", "생활용품", "8,000원", "◒", "lamp"],
    ["새 학기와 함께하는 백팩", "패션 · 잡화", "18,000원", "▣", "bag"],
  ],
  events: [
    ["대학생 웹 서비스 공모전", "공모전", "개발 · 기획", "WEB", "web"],
    ["캠퍼스 아이디어 챌린지", "공모전", "아이디어 · 창업", "IDEA", "idea"],
    ["함께 만드는 캠퍼스 플리마켓", "이벤트", "교내 행사", "CAMPUS", "campus"],
    ["지속가능한 내일, 그린 챌린지", "이벤트", "환경 · 사회", "GREEN", "green"],
  ],
  teams: [
    [
      "캠퍼스 웹 서비스 개발 팀원 모집",
      "프로젝트",
      "프론트엔드 · 백엔드",
      "DEV",
      "web",
    ],
    [
      "공모전 아이디어를 함께 만들어요",
      "공모전",
      "기획 · 디자인",
      "IDEA",
      "idea",
    ],
    [
      "매일 조금씩, 알고리즘 스터디",
      "스터디",
      "알고리즘 · 자료구조",
      "CODE",
      "code",
    ],
    [
      "교내 마케팅 콘텐츠 팀원 모집",
      "프로젝트",
      "영상 · 콘텐츠",
      "TEAM",
      "campus",
    ],
  ],
};
export default function Catalog({ page }) {
  const [query, setQuery] = useState(""),
    [tab, setTab] = useState("전체"),
    [detail, setDetail] = useState(null),
    [compose, setCompose] = useState(false),
    [saved, setSaved] = useState([]);
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") {
        setDetail(null);
        setCompose(false);
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  const data = datasets[page];
  const tags = ["전체", ...new Set(data.map((d) => d[1]))];
  const type = { market: "상품", events: "공모전·이벤트", teams: "모집" }[page];
  return (
    <>
      <div className="catalog-note">
        디자인 미리보기 · 아래 내용은 시안용 예시이며 실제 모집·거래 정보가
        아닙니다.
      </div>
      <section className="panel catalog">
        <div className="section-title">
          <div>
            <h2>
              {
                {
                  market: "중고거래",
                  events: "공모전 · 대외활동 · 이벤트",
                  teams: "팀 모집",
                }[page]
              }
            </h2>
            <p className="muted">
              {page === "market"
                ? "필요한 물건에 새로운 가치를 더해요."
                : page === "events"
                  ? "관심 있는 분야의 새로운 기회를 만나보세요."
                  : "같은 목표를 가진 동료를 만나보세요."}
            </p>
          </div>
          <button className="button" onClick={() => setCompose(true)}>
            <Plus size={17} />
            {type} 등록
          </button>
        </div>
        <div className="catalog-toolbar">
          <div className="chips">
            {tags.map((t) => (
              <button
                key={t}
                className={tab === t ? "active" : ""}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
          <label className="search-field">
            <Search size={17} />
            <input
              aria-label={type + " 검색"}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="관심 있는 키워드를 검색해보세요"
            />
          </label>
        </div>
        <div
          className={"catalog-grid " + (page === "teams" ? "team-grid" : "")}
        >
          {data
            .filter(
              (d) => (tab === "전체" || d[1] === tab) && d[0].includes(query),
            )
            .map((d, n) => (
              <article className="catalog-card" key={d[0]}>
                <button
                  className={"catalog-art " + d[4]}
                  onClick={() => setDetail(d)}
                >
                  <span className="art-label">RELINK CAMPUS</span>
                  <strong>{d[3]}</strong>
                  <span>{d[1]}</span>
                </button>
                <div className="catalog-copy">
                  <small>{d[1]} · 시안 예시</small>
                  <h3>
                    <button onClick={() => setDetail(d)}>{d[0]}</button>
                  </h3>
                  <strong className="catalog-value">{d[2]}</strong>
                  <div className="section-title">
                    <small>
                      {page === "teams"
                        ? "모집 예시 · 2명"
                        : "교내 구성원을 위한 연결"}
                    </small>
                    <button
                      className="icon-button"
                      aria-label={d[0] + " 관심 저장"}
                      aria-pressed={saved.includes(d[0])}
                      onClick={() =>
                        setSaved((s) =>
                          s.includes(d[0])
                            ? s.filter((x) => x !== d[0])
                            : [...s, d[0]],
                        )
                      }
                    >
                      <Bookmark
                        size={18}
                        fill={saved.includes(d[0]) ? "#16886b" : "none"}
                      />
                    </button>
                  </div>
                </div>
              </article>
            ))}
        </div>
        {!data.some(
          (d) => (tab === "전체" || d[1] === tab) && d[0].includes(query),
        ) && (
          <div className="empty">
            <Search size={35} />
            <h3>검색 결과가 없어요</h3>
            <p>다른 키워드로 검색해주세요.</p>
          </div>
        )}
      </section>
      {(detail || compose) && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setDetail(null);
            setCompose(false);
          }}
        >
          <section
            className="catalog-dialog panel"
            role="dialog"
            aria-modal="true"
            aria-label={type + " 미리보기"}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              autoFocus
              className="modal-close icon-button"
              aria-label="미리보기 닫기"
              onClick={() => {
                setDetail(null);
                setCompose(false);
              }}
            >
              <X />
            </button>
            {compose ? (
              <>
                <h2>{type} 등록</h2>
                <p className="muted">
                  등록 화면 미리보기입니다. 아직 서버에 저장되지 않습니다.
                </p>
                <label className="field">
                  <span>제목</span>
                  <input placeholder="제목을 입력해주세요" maxLength={100} />
                </label>
                {page === "market" && (
                  <label className="field">
                    <span>가격</span>
                    <input type="number" min="0" placeholder="가격 (원)" />
                  </label>
                )}
                <label className="field">
                  <span>상세 설명</span>
                  <textarea rows={5} placeholder="내용을 입력해주세요" />
                </label>
                <button className="button" disabled>
                  서버 연결 후 등록할 수 있습니다
                </button>
              </>
            ) : (
              <>
                <div className={"catalog-art " + detail[4]}>
                  <span className="art-label">RELINK CAMPUS</span>
                  <strong>{detail[3]}</strong>
                  <span>{detail[1]}</span>
                </div>
                <h1>{detail[0]}</h1>
                <strong className="catalog-value">{detail[2]}</strong>
                <p className="muted">
                  PDF 디자인을 참고한 상세 화면 예시입니다. 실제 게시물이 아니며
                  거래·지원은 처리되지 않습니다.
                </p>
                <button className="button" disabled>
                  {page === "market"
                    ? "채팅 연결 준비 중"
                    : "지원 연결 준비 중"}
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
