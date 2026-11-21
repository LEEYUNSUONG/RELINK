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

            ObjectNode item = items.addObject();
            item.put("sourceId", "kstartup:" + id);
            item.put("country", "KR");
            item.put("title", title);
            item.put("type", type);
            item.put("summary", cleaned);
            item.put("sourceUrl", url);
            item.put("deadline", deadline.toString());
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
