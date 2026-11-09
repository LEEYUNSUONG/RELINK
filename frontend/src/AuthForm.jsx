import React, { useState } from "react";
import { request, jsonPost } from "./api";
export default function AuthForm({ signup, onSuccess, onNavigate }) {
  const [email, setEmail] = useState(""),
    [name, setName] = useState(""),
    [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    if (signup && password !== confirmation) {
      setError("비밀번호 확인이 일치하지 않습니다.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const user = await request(
        "/auth/" + (signup ? "signup" : "login"),
        jsonPost(
          signup ? { email, displayName: name, password } : { email, password },
        ),
      );
      onSuccess(user);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="auth-page">
      <div className="auth-intro">
        <span>🌱 RELINK</span>
        <h1>
          {signup
            ? "지금, 새로운 캠퍼스 생활을 시작하세요."
            : "다시 연결되는 우리 캠퍼스"}
        </h1>
        <p>
          잃어버린 물건부터 새로운 인연까지,
          <br />
          우리의 캠퍼스를 더 가깝게.
        </p>
        <img src="/assets/campus.png" alt="캠퍼스 풍경" />
      </div>
      <form className="panel auth-form" onSubmit={submit}>
        <h2>{signup ? "회원가입" : "로그인"}</h2>
        <p className="muted">
          {signup
            ? "계정을 만들고 내 물건의 매칭 결과를 확인해보세요."
            : "등록한 물건과 매칭 결과를 확인해보세요."}
        </p>
        {signup && (
          <label className="field">
            <span>이름</span>
            <input
              aria-label="이름"
              autoComplete="name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}
        <label className="field">
          <span>이메일</span>
          <input
            aria-label="이메일"
            type="email"
            autoComplete="username"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="field">
          <span>비밀번호</span>
          <input
            type="password"
            aria-label="비밀번호"
            autoComplete={signup ? "new-password" : "current-password"}
            required
            minLength={signup ? 10 : 1}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {signup && <small>10자 이상 128자 이하로 입력해주세요.</small>}
        </label>
        {signup && (
          <label className="field">
            <span>비밀번호 확인</span>
            <input
              type="password"
              aria-label="비밀번호 확인"
              autoComplete="new-password"
              required
              maxLength={128}
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="button" disabled={busy}>
          {busy ? "처리 중…" : signup ? "가입하고 시작하기" : "로그인"}
        </button>
        <p className="auth-switch">
          {signup ? "이미 계정이 있나요?" : "아직 계정이 없나요?"}{" "}
          <button
            type="button"
            className="text-button"
            onClick={() => onNavigate(signup ? "login" : "signup")}
          >
            {signup ? "로그인" : "회원가입"}
          </button>
        </p>
      </form>
    </section>
  );
}
