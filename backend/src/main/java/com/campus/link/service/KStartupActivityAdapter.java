package com.campus.link.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;

/** Converts the official K-Startup announcement JSON into the site's normalized activity feed. */
public final class KStartupActivityAdapter {
    private KStartupActivityAdapter() {}

    public static ObjectNode normalize(JsonNode payload, ObjectMapper mapper) {
        JsonNode data = payload.path("data");
        if (!data.isArray()) throw new IllegalArgumentException("K-Startup data array missing");
        ArrayNode items = mapper.createArrayNode();
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Seoul"));

        for (JsonNode record : data) {
            String id = field(record, "pbanc_sn");
            String title = field(record, "biz_pbanc_nm");
            String deadlineText = field(record, "pbanc_rcpt_end_dt");
            String url = firstNonblank(field(record, "detl_pg_url"), field(record, "biz_aply_url"), field(record, "biz_gdnc_url"));
            LocalDate deadline = date(deadlineText);
            if (id.isBlank() || title.isBlank() || deadline == null || deadline.isBefore(today) ||
                !url.startsWith("https://") || title.length() > 100) continue;

            String host = firstNonblank(field(record, "pbanc_ntrp_nm"), field(record, "sprv_inst"));
            String target = firstNonblank(field(record, "aply_trgt_ctnt"), field(record, "aply_trgt"));
            String category = field(record, "supt_biz_clsfc");
            String description = firstNonblank(field(record, "pbanc_ctnt"), field(record, "supt_ctnt"), target, title);
            String cleaned = cleanText(description);
            if (cleaned.isBlank()) cleaned = title;
            if (cleaned.length() > 3000) cleaned = cleaned.substring(0, 2999) + "…";
            String type = kind(title, category);
            LocalDate start = date(field(record, "pbanc_rcpt_bgng_dt"));
            String applicationUrl = secureUrl(field(record, "biz_aply_url"));
            String posterUrl = secureUrl(firstNonblank(
                field(record, "image_url"), field(record, "img_url"),
                field(record, "poster_url"), field(record, "thumb_url")));
            ArrayNode details = mapper.createArrayNode();
            addDetail(details, "사업 안내", field(record, "biz_intrd_info"), cleaned);
            addDetail(details, "지원 내용", field(record, "supt_ctnt"), cleaned);
            addDetail(details, "모집 대상 · 자격", target, cleaned);
            addDetail(details, "신청 제외 대상", field(record, "aply_excl_trgt_ctnt"), cleaned);
            addDetail(details, "우대 사항", field(record, "prfn_matr"), cleaned);
            addDetail(details, "온라인 접수 방법", field(record, "aply_mthd_onli_rcpt_istc"), cleaned);
            addDetail(details, "이메일 접수 방법", field(record, "aply_mthd_eml_rcpt_istc"), cleaned);
            addDetail(details, "방문 접수 방법", field(record, "aply_mthd_vst_rcpt_istc"), cleaned);
            addDetail(details, "우편 접수 방법", field(record, "aply_mthd_pssr_rcpt_istc"), cleaned);
            addDetail(details, "팩스 접수 방법", field(record, "aply_mthd_fax_rcpt_istc"), cleaned);
            addDetail(details, "기타 신청 안내", field(record, "aply_mthd_etc_istc"), cleaned);
            addDetail(details, "문의처", field(record, "prch_cnpl_no"), cleaned);

            ObjectNode item = items.addObject();
            item.put("sourceId", "kstartup:" + id);
            item.put("country", "KR");
            item.put("title", title);
            item.put("type", type);
            item.put("summary", cleaned);
            item.put("sourceUrl", url);
            item.put("deadline", deadline.toString());
            if (start != null) item.put("startDate", start.toString());
            if (!applicationUrl.isBlank()) item.put("applicationUrl", applicationUrl);
            if (!posterUrl.isBlank()) item.put("imageUrl", posterUrl);
            if (!details.isEmpty()) item.put("detailsJson", details.toString());
            item.put("host", clip(host));
            item.put("target", clip(cleanText(target)));
            item.put("region", clip(field(record, "supt_regin")));
            item.put("field", "경영·서비스");
            item.put("subfield", "창업");
            item.put("relatedDepartment", "창업·경영 관련 학과");
            item.put("skills", clip(category));
        }
        ObjectNode result = mapper.createObjectNode();
        result.set("items", items);
        return result;
    }

    private static void addDetail(ArrayNode details, String label, String content, String summary) {
        String cleaned = cleanText(content);
        if (cleaned.isBlank() || cleaned.equals(summary) || details.size() >= 12) return;
        if (cleaned.length() > 1500) cleaned = cleaned.substring(0, 1499) + "…";
        ObjectNode section = details.addObject();
        section.put("label", label);
        section.put("text", cleaned);
    }

    private static String secureUrl(String value) {
        return value.startsWith("https://") && value.length() <= 255 && !value.matches(".*\\s.*")
            ? value : "";
    }

    static String kind(String title, String category) {
        String name = title.toLowerCase(Locale.ROOT);
        if (name.contains("공모전") || name.contains("경진대회") || name.contains("해커톤") || name.contains("아이디어톤"))
            return "공모전";
        if (category.contains("행사") || category.contains("네트워크") || name.contains("세미나") || name.contains("박람회"))
            return "이벤트";
        return "대외활동";
    }

    static LocalDate date(String input) {
        try {
            if (input.matches("\\d{8}")) return LocalDate.parse(input, java.time.format.DateTimeFormatter.BASIC_ISO_DATE);
            if (input.length() >= 10) return LocalDate.parse(input.substring(0, 10));
        } catch (Exception ignored) {}
        return null;
    }

    static String cleanText(String input) {
        return input.replaceAll("(?is)<script[^>]*>.*?</script>", " ")
            .replaceAll("(?is)<style[^>]*>.*?</style>", " ")
            .replaceAll("(?s)<[^>]*>", " ")
            .replace("&nbsp;", " ").replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
            .replaceAll("\\s+", " ").trim();
    }

    static String field(JsonNode n, String name) {
        return n.path(name).asText("").trim();
    }

    private static String clip(String text) {
        return text.substring(0, Math.min(100, text.length()));
    }

    private static String firstNonblank(String... options) {
        for (String candidate : options) if (!candidate.isBlank()) return candidate;
        return "";
    }
}
