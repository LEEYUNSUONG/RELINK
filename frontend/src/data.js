export const nav = [
  ["home", "홈", "House"],
  ["lost", "분실물 찾기", "Search"],
  ["report-found", "습득물 등록", "Package"],
  ["market", "중고거래", "Tags"],
  ["events", "공모전 · 이벤트", "Trophy"],
  ["teams", "팀 모집", "Users"],
  ["support", "지원", "FileQuestion"],
];
export const titles = {
  home: "더 편리한 대학생활,",
  lost: "분실물 찾기",
  market: "필요한 것을 다시, 가치 있게",
  events: "캠퍼스 밖의 더 넓은 기회,",
  teams: "함께하면 더 커지는 가능성",
  support: "궁금한 점이 있으신가요?",
  profile: "내 프로필",
  settings: "설정",
  notifications: "알림",
  "report-lost": "분실물 신고",
  "report-found": "습득물 등록",
  matches: "AI 매칭 결과",
};
// Lost and found ids come from separate sequences, so ids alone cannot order them together.
export const oldestFirst = (a, b) =>
  new Date(a.createdAt) - new Date(b.createdAt) || a.id - b.id;
export function filterItems(
  items,
  { kind = "all", query = "", category = "", days = "", sort = "latest" },
) {
  const now = Date.now();
  const keyword = query.trim().toLowerCase();
  return items
    .filter(
      (i) =>
        (kind === "all" ||
          (kind === "returned"
            ? i.status === "RETURNED"
            : i.kind === kind && i.status === "ACTIVE")) &&
        (!category || i.categoryCode === category) &&
        (!keyword ||
          `${i.name} ${i.description}`.toLowerCase().includes(keyword)) &&
        (!days ||
          now - new Date(i.occurredOn).getTime() <= Number(days) * 86400000),
    )
    .sort((a, b) =>
      sort === "oldest" ? oldestFirst(a, b) : oldestFirst(b, a),
    );
}
