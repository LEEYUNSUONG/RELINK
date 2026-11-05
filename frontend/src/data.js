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
export function filterItems(
  items,
  { kind = "all", query = "", category = "", days = "", sort = "latest" },
) {
  const now = Date.now();
  return items
    .filter(
      (i) =>
        (kind === "all" ||
          (kind === "returned"
            ? i.status === "RETURNED"
            : i.kind === kind && i.status === "ACTIVE")) &&
        (!category || i.categoryCode === category) &&
        (!query ||
          `${i.name} ${i.description}`
            .toLowerCase()
            .includes(query.toLowerCase())) &&
        (!days ||
          now - new Date(i.occurredOn).getTime() <= Number(days) * 86400000),
    )
    .sort((a, b) => (sort === "oldest" ? a.id - b.id : b.id - a.id));
}
