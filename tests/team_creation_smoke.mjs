/** End-to-end smoke test: a signed-in user can create and retrieve team posts. */
import { spawn } from "node:child_process";

const base = "http://127.0.0.1:18085";
const jars = process.env.TEST_JARS || "";
if (!jars) throw new Error("Set TEST_JARS to the backend dependency JAR classpath");
const server = spawn("java", [
  "-cp", `backend/target/classes:${jars}`,
  "com.campus.link.CampusLinkApplication",
  "--server.port=18085", "--server.address=127.0.0.1",
  "--spring.datasource.url=jdbc:h2:mem:relink_team_test;DB_CLOSE_DELAY=-1",
  "--spring.datasource.driver-class-name=org.h2.Driver",
  "--spring.datasource.username=sa", "--spring.datasource.password=",
  "--spring.jpa.hibernate.ddl-auto=create-drop", "--spring.jpa.show-sql=false",
  "--app.ai.enabled=false", "--app.email.require-verification=false"
], { cwd: new URL("../", import.meta.url).pathname, stdio: ["ignore", "pipe", "pipe"] });
let logs = "";
for (const stream of [server.stdout, server.stderr]) {
  stream.on("data", chunk => { logs = (logs + chunk.toString()).slice(-14000); });
}
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const cookies = new Map();
const saveCookies = response => {
  for (const header of response.headers.getSetCookie()) {
    const cookie = header.split(";")[0];
    const index = cookie.indexOf("=");
    if (index > 0) cookies.set(cookie.slice(0, index), cookie.slice(index + 1));
  }
};
const cookieHeader = () => ({ Cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join("; ") });
async function request(method, path, body, expected = 200) {
  let headers = cookieHeader();
  if (method !== "GET") {
    const csrfResponse = await fetch(`${base}/api/csrf`, { headers });
    saveCookies(csrfResponse);
    const csrf = await csrfResponse.json();
    headers = { ...cookieHeader(), [csrf.headerName]: csrf.token, "Content-Type": "application/json" };
  }
  const response = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  saveCookies(response);
  const raw = await response.text();
  if (response.status !== expected) throw new Error(`${method} ${path}: expected ${expected}, got ${response.status}: ${raw.slice(0, 500)}`);
  return raw ? JSON.parse(raw) : null;
}
try {
  let healthy = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error("Backend stopped unexpectedly");
    try { if ((await fetch(`${base}/api/health`)).ok) { healthy = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  assert(healthy, "Backend did not become healthy");

  await request("POST", "/api/auth/signup", {
    username: "teamtest01", password: "Abc123!", passwordConfirm: "Abc123!",
    email: "teamtest01@example.com", name: "팀 기능 테스트",
    termsAccepted: true, privacyAccepted: true
  }, 201);
  const user = await request("POST", "/api/auth/login", { username: "teamtest01", password: "Abc123!" });
  assert(user.id, "Login failed");

  const general = await request("POST", "/api/teams", {
    title: "새 팀 모집", content: "기획과 디자인을 함께할 동료를 찾아요.",
    recruitCount: 3, roles: ["기획", "디자인"], deadline: null, opportunityId: null
  });
  assert(general.id && general.leaderId === user.id, "Created team was not assigned to the author");
  const linked = await request("POST", "/api/teams", {
    title: "연결된 대외활동 팀", content: "대외활동에 참여할 팀원 모집",
    recruitCount: 2, roles: ["발표"], deadline: "2026-12-31", opportunityId: 123
  });
  assert(linked.id && linked.opportunityId === 123, "Linked opportunity ID was not retained");
  const teams = await request("GET", "/api/teams");
  assert(teams.some(team => team.id === general.id && team.roles === "기획|디자인"), "General team was not listed");
  assert(teams.some(team => team.id === linked.id), "Linked team was not listed");

  const support = await request("GET", "/api/support");
  const faqs = Array.isArray(support) ? support : (support.faqs || support.articles || []);
  assert(faqs.length >= 1, "Support endpoint did not return FAQ articles");
  console.log(JSON.stringify({ result: "PASS", createdTeams: [general.id, linked.id], listedTeams: teams.length, faqCount: faqs.length }));
} catch (error) {
  console.error(error.stack || error.message);
  console.error("Recent backend logs:", logs.slice(-3500));
  process.exitCode = 1;
} finally {
  server.kill("SIGTERM");
}
