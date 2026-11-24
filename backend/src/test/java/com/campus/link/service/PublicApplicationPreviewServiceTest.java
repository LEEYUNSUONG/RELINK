package com.campus.link.service;

import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class PublicApplicationPreviewServiceTest {
    private static final String FORM_URL =
        "https://docs.google.com/forms/d/e/1FAIpQLSdS02mXhO6ICKltlsNbqrwOnIGCq7xDrR7MvNcuyeA0sWqhMA/viewform";

    @Test
    void parsesPublicIntroductionSectionsAndPosterWithoutFormFields() {
        String html = """
            <html><body><div>
              <div>AI를 활용해 콘텐츠 아이디어를 발굴할 참가자를 모집합니다.<br>
               - 모집기간: 2026. 11. 10. ~ 11. 23. 15:00<br>
               - 교육일정: 11. 28. ~ 11. 29.<br>
               - 교육장소: 전북콘텐츠융합진흥원 1층<br>
               - 모집대상: 전북 청년 15명<br>
               - 참가비: 무료<br>
               - 참여혜택: 중식 제공<br>
               - 문의: 1533-4260</div>
              <img src="https://docs.google.com/forms-images-rt/public-form-poster=w1080">
              <div>응답자의 개인정보를 입력하세요.</div>
            </div></body></html>
            """;
        Map<String, Object> preview =
            PublicApplicationPreviewService.parsePublicForm(html, FORM_URL);
        assertThat(preview).containsEntry("available", true);
        assertThat((String) preview.get("posterUrl")).contains("forms-images-rt/");
        assertThat((String) preview.get("lead")).contains("콘텐츠 아이디어");
        assertThat(preview.get("sections").toString()).contains("모집기간", "교육장소", "참여혜택");
        assertThat(preview.toString()).doesNotContain("응답자의 개인정보");
    }

    @Test
    void allowsOnlyPublishedGoogleFormsAndNoRedirectToForeignHosts() {
        assertThat(PublicApplicationPreviewService.validFormUrl(FORM_URL)).isNotNull();
        assertThat(PublicApplicationPreviewService.validFormUrl(
            "https://evil.example.com/forms/d/e/123/viewform")).isNull();
        assertThat(PublicApplicationPreviewService.validFormUrl(
            "http://docs.google.com/forms/d/e/123/viewform")).isNull();
        assertThat(PublicApplicationPreviewService.validFormUrl(
            "https://docs.google.com/forms/d/secret/edit")).isNull();
    }
}
