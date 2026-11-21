import React, { useEffect, useState } from "react";
import { api, resetCsrf } from "./client";

export function TermsConsent({ terms, privacy, onTermsChange, onPrivacyChange }) {
  return (
    <div className="signup-terms">
      <details>
        <summary>서비스 이용약관 보기</summary>
        <p>RELINK는 대학생이 중고거래, 분실물, 팀 모집 등의 정보를 등록하고 소통하는 플랫폼입니다. 이용자는 타인의 권리를 침해하거나 허위 정보를 게시해서는 안 됩니다. 서비스 내 거래·연락 시 상대방과 내용을 확인해주세요.</p>
      </details>
      <label>
        <input name="termsAccepted" type="checkbox" value="true" checked={terms} onChange={(e) => onTermsChange(e.target.checked)} />
        <span><strong>[필수]</strong> 서비스 이용약관에 동의합니다.</span>
      </label>
      <details>
        <summary>개인정보 수집·이용 안내 보기</summary>
        <p>로그인·계정 관리를 위해 아이디 또는 소셜 로그인 제공사 및 고유 식별자, 표시 이름, 제공에 동의한 이메일을 처리합니다. 학교·학과 등 프로필은 선택 사항입니다. 계정 탈퇴 시 소셜 로그인 연결 정보는 삭제됩니다.</p>
      </details>
      <label>
        <input name="privacyAccepted" type="checkbox" value="true" checked={privacy} onChange={(e) => onPrivacyChange(e.target.checked)} />
        <span><strong>[필수]</strong> 개인정보 수집·이용에 동의합니다.</span>
      </label>
    </div>
  );
}

export function SocialEntry({ config }) {
  const options = [
    { id: "kakao", label: "카카오로 계속하기", enabled: config.kakaoLoginEnabled },
    { id: "google", label: "Google로 계속하기", enabled: config.googleLoginEnabled },
  ];
  return (
    <section className="social-entry" aria-label="간편 로그인">
      <div className="social-divider"><span>또는 간편하게 시작하기</span></div>
      {options.map((option) => (
        <button key={option.id} type="button" className={"social-button social-" + option.id}
          disabled={!option.enabled} onClick={() => window.location.assign("/api/auth/social/start/" + option.id)}>
          {option.id === "kakao" ? <span className="social-logo">●</span> : <span className="social-logo google-g">G</span>}
          {option.label}{!option.enabled && <small>설정 전</small>}
        </button>
      ))}
      {!config.googleLoginEnabled && !config.kakaoLoginEnabled && (
        <p className="social-unavailable">소셜 로그인은 관리자 API 키 등록 후 사용할 수 있어요.</p>
      )}
    </section>
  );
}

export function SocialConsent({ onLogin }) {
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/auth/social/pending").then(setPending).catch((e) => setError(e.message));
  }, []);

  const complete = async (e) => {
    e.preventDefault();
    if (!terms || !privacy) {
      setError("필수 약관에 모두 동의해주세요.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const user = await api("/auth/social/complete", {
        method: "POST", body: { termsAccepted: terms, privacyAccepted: privacy },
      });
      resetCsrf();
      window.history.replaceState(null, "", "/");
      onLogin(user);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    try { await api("/auth/social/cancel", { method: "POST" }); } catch (_) { /* The pending session may already have expired. */ }
    window.location.assign("/");
  };

  return (
    <div className="auth-card social-consent">
      <h1>간편 회원가입</h1>
      {pending ? (
        <>
          <p>{pending.provider === "kakao" ? "카카오" : "Google"} 계정 인증을 완료했어요.</p>
          <p className="social-welcome">{pending.name ? pending.name + "님, " : ""}RELINK에서 환영해요!</p>
          {pending.email && <p className="social-email">{pending.email}</p>}
          <form onSubmit={complete}>
            <TermsConsent terms={terms} privacy={privacy} onTermsChange={setTerms} onPrivacyChange={setPrivacy} />
            {error && <p className="field-error" role="alert">{error}</p>}
            <button className="primary full" disabled={busy || !terms || !privacy}>
              {busy ? "가입 처리 중…" : "동의하고 바로 가입하기"}
            </button>
          </form>
        </>
      ) : (
        <p>{error || "카카오·구글 계정 정보를 확인하고 있어요…"}</p>
      )}
      <button type="button" className="text-button" onClick={cancel}>취소하고 돌아가기</button>
    </div>
  );
}
