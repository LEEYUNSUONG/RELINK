package com.campus.link.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class KStartupActivityAdapterTest {
    private final ObjectMapper json = new ObjectMapper();

    @Test
    void convertsOfficialColumnsIntoAContestAndPlainTextSummary() throws Exception {
        var raw = json.readTree("""
          {"data":[
            {"pbanc_sn":179410,"biz_pbanc_nm":"대학생 창업 아이디어 공모전",
             "pbanc_rcpt_end_dt":20991231,"detl_pg_url":"https://www.k-startup.go.kr/web/notice/179410",
             "pbanc_ntrp_nm":"창업지원센터","aply_trgt_ctnt":"대학생",
             "pbanc_ctnt":"<p>창업 아이디어를 모집합니다.</p><script>bad()</script>",
             "supt_biz_clsfc":"사업화","supt_regin":"전국"}
          ]}
        """);
        var items = KStartupActivityAdapter.normalize(raw, json).path("items");
        assertThat(items.size()).isEqualTo(1);
        var contest = items.get(0);
        assertThat(contest.path("sourceId").asText()).isEqualTo("kstartup:179410");
        assertThat(contest.path("type").asText()).isEqualTo("공모전");
        assertThat(contest.path("deadline").asText()).isEqualTo("2099-12-31");
        assertThat(contest.path("summary").asText()).isEqualTo("창업 아이디어를 모집합니다.");
        assertThat(contest.path("field").asText()).isEqualTo("경영·서비스");
    }

    @Test
    void ignoresExpiredRecordsOrMissingSecureOriginalLink() throws Exception {
        var raw = json.readTree("""
          {"data":[
            {"pbanc_sn":1,"biz_pbanc_nm":"종료된 공모전","pbanc_rcpt_end_dt":20000101,
             "detl_pg_url":"https://example.com/old"},
            {"pbanc_sn":2,"biz_pbanc_nm":"안전하지 않은 주소","pbanc_rcpt_end_dt":20991231,
             "detl_pg_url":"http://example.com/insecure"}
          ]}
        """);
        assertThat(KStartupActivityAdapter.normalize(raw, json).path("items").size()).isZero();
    }

    @Test
    void rejectsUnexpectedApiErrorsInsteadOfTreatingThemAsEmptyData() throws Exception {
        var raw = json.readTree("{\"errMsg\":\"SERVICE_KEY_IS_NOT_REGISTERED_ERROR\"}");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> KStartupActivityAdapter.normalize(raw, json))
            .isInstanceOf(IllegalArgumentException.class);
    }
}
