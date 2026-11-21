import React, { useEffect, useState } from "react";
import { api, resetCsrf } from "./client";

function AgreementDocument({ kind }) {
  if (kind === "terms") {
    return (
      <div className="terms-document">
        <h3>RELINK 서비스 이용약관</h3>
        <p className="terms-revision">교내 프로젝트용 약관 초안 · 2026년 11월 21일</p>
        <h4>제1조 (목적 및 서비스)</h4>
        <p>RELINK는 대학생이 중고물품, 분실물, 공모전·이벤트, 팀 모집 등의 정보를 공유하고 소통하도록 돕는 서비스입니다. 이 약관은 RELINK 이용 과정에서 이용자와 RELINK 프로젝트팀 사이의 기본적인 권리·의무를 안내합니다.</p>
        <h4>제2조 (가입 및 계정 관리)</h4>
        <p>이용자는 이메일 또는 카카오·Google 계정으로 가입할 수 있습니다. 타인의 계정을 무단 사용하거나 거짓 정보를 입력해서는 안 되며, 자신의 로그인 정보와 계정을 안전하게 관리해야 합니다.</p>
        <h4>제3조 (게시물 및 거래)</h4>
        <p>이용자는 게시물과 사진에 대한 적법한 권리를 보유해야 하며, 상품 상태·가격·거래 조건 등을 사실대로 기재해야 합니다. 중고거래, 분실물 인계, 팀 모집 등에서 발생하는 개별 약속과 거래 조건은 당사자가 직접 확인해야 합니다.</p>
        <h4>제4조 (금지 행위)</h4>
        <p>허위 게시물, 사기, 불법 물품 등록, 타인 비방, 개인정보 무단 공개, 저작권 침해, 서비스 운영 방해 및 타인 계정 도용을 금지합니다.</p>
        <h4>제5조 (서비스 운영)</h4>
        <p>RELINK는 안전한 이용을 위해 운영 정책을 위반한 게시물의 노출을 제한하거나 이용을 제한할 수 있습니다. 점검·기술적 사유로 일부 기능이 중단될 수 있으며, 중요한 변경사항은 서비스 내 공지 등을 통해 안내합니다.</p>
        <h4>제6조 (탈퇴 및 문의)</h4>
        <p>이용자는 계정 설정에서 탈퇴할 수 있습니다. 탈퇴 시 계정 정보는 별도의 개인정보 안내에 따라 처리하며, 게시물 등 다른 이용자와 관련된 기록은 별도 정책에 따라 처리할 수 있습니다. 문의는 서비스의 '지원 → 문의하기' 메뉴를 이용해주세요.</p>
      </div>
    );
  }

  return (
    <div className="terms-document">
      <h3>RELINK 개인정보 수집·이용 동의</h3>
      <p className="terms-revision">교내 프로젝트용 개인정보 안내 초안 · 2026년 11월 21일</p>
      <h4>1. 수집·이용 목적</h4>
      <p>회원가입·본인 계정 식별, 로그인 상태 유지, 게시물·채팅 등 회원 기능 제공, 계정 관리 및 부정 이용 방지에 사용합니다.</p>
      <h4>2. 수집하는 개인정보</h4>
      <ul>
        <li><strong>이메일 가입:</strong> 아이디, 비밀번호(암호화하여 저장), 이메일</li>
        <li><strong>카카오·Google 가입:</strong> 로그인 제공사, 제공사 이용자 식별자, 제공되는 경우 프로필 이름·이메일</li>
        <li><strong>선택 입력:</strong> 이름, 학교, 학과, 관심 분야 등 이용자가 직접 등록한 프로필 정보</li>
        <li><strong>서비스 이용 과정:</strong> 작성한 게시물, 채팅 내용, 서비스 기능 사용에 필요한 기록</li>
      </ul>
      <p>카카오·Google의 계정 비밀번호는 RELINK가 수집하지 않습니다. 제공사에서 전달한 이메일이 없는 경우에도 소셜 식별자로 가입할 수 있습니다.</p>
      <h4>3. 보유 및 이용 기간</h4>
      <p>회원정보는 회원 탈퇴 시까지 이용합니다. 탈퇴하면 이메일·표시 이름·소셜 연동 정보 등 계정 개인정보를 삭제하거나 비식별 처리합니다. 다만 작성한 게시물 및 관계 법령상 별도로 보관해야 하는 정보는 해당 목적과 정책에 따라 처리될 수 있습니다.</p>
      <h4>4. 동의 거부 권리 및 불이익</h4>
      <p>개인정보 수집·이용 동의를 거부할 수 있습니다. 다만 회원가입에 필요한 정보의 수집·이용에 동의하지 않으면 회원가입 및 회원 전용 기능 이용이 제한됩니다. 학교·학과 등 선택 정보는 입력하지 않아도 가입할 수 있습니다.</p>
      <h4>5. 문의</h4>
      <p>개인정보 관련 문의는 RELINK의 '지원 → 문의하기' 메뉴를 이용해주세요.</p>
    </div>
  );
}

export function TermsConsent({ terms, privacy, onTermsChange, onPrivacyChange }) {
  const [expanded, setExpanded] = useState(null);
  const allChecked = Boolean(terms && privacy);
  const toggleAll = (checked) => {
    onTermsChange(checked);
    onPrivacyChange(checked);
  };
  return (
    <section className="signup-terms" aria-label="RELINK 회원가입 약관 동의">
      <div className="terms-heading">
        <strong>RELINK 이용약관 동의</strong>
        <span>필수 항목 2개에 동의해야 가입할 수 있어요.</span>
      </div>
      <label className="terms-check terms-all">
        <input type="checkbox" checked={allChecked} onChange={(e) => toggleAll(e.target.checked)} />
        <span>전체 동의하기</span>
      </label>
      {[
        ["terms", "termsAccepted", "서비스 이용약관", terms, onTermsChange],
        ["privacy", "privacyAccepted", "개인정보 수집·이용", privacy, onPrivacyChange],
      ].map(([kind, name, title, checked, onChange]) => (
        <div className="terms-item" key={kind}>
          <div className="terms-item-heading">
            <label className="terms-check">
              <input name={name} type="checkbox" value="true" checked={checked} onChange={(e) => onChange(e.target.checked)} />
              <span className="terms-required">[필수]</span>
              <span>{title} 동의</span>
            </label>
            <button type="button" className="terms-toggle" aria-expanded={expanded === kind}
              aria-controls={"terms-document-" + kind} onClick={() => setExpanded(expanded === kind ? null : kind)}>
              {expanded === kind ? "접기" : "내용 보기"}
            </button>
          </div>
          {expanded === kind && <div id={"terms-document-" + kind} className="terms-content"><AgreementDocument kind={kind} /></div>}
        </div>
      ))}
      <p className="terms-footnote">위 동의는 카카오·Google에서 요청하는 정보 제공 동의와 별개입니다.</p>
    </section>
  );
}

export function TermsPreview({ onClose }) {
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  return (
    <div className="auth-card terms-preview-card">
      <h1>RELINK 약관 미리보기</h1>
      <p>회원가입 시 보여주는 약관 화면입니다. 여기서 체크해도 실제 가입이나 계정 정보는 변경되지 않습니다.</p>
      <TermsConsent terms={terms} privacy={privacy} onTermsChange={setTerms} onPrivacyChange={setPrivacy} />
      <p className="terms-preview-status" role="status">{terms && privacy ? "필수 약관에 모두 동의한 상태입니다." : "필수 약관에 동의해야 가입 버튼이 활성화됩니다."}</p>
      <button type="button" className="primary full" onClick={onClose}>미리보기 닫기</button>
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
