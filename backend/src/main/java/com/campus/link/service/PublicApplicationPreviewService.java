package com.campus.link.service;

import com.campus.link.entity.Opportunity;
import com.campus.link.repo.OpportunityRepository;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.springframework.stereotype.Service;

/**
 * Reads only publicly published Google Forms introductions and posters.
 * Never accesses form responses, question answers, sign-in sessions, or submission endpoints.
 */
@Service
public class PublicApplicationPreviewService {
    private static final int MAX_PAGE_BYTES = 2_000_000;
    private static final int MAX_POSTER_BYTES = 6_000_000;
    private static final Duration CACHE_TTL = Duration.ofHours(6);
    private static final Pattern FORM_PATH =
        Pattern.compile("^/forms/d/e/[A-Za-z0-9_-]+/viewform/?$");
    private static final String KNOWN_EXAMPLE_TITLE =
        "2026 전북콘텐츠코리아랩 AI 활용 콘텐츠(캐릭터) 아이디어 발굴 캠프";
    // User supplied this public registration link; an example where the K-Startup API may omit it.
    private static final String KNOWN_EXAMPLE_FORM =
        "https://docs.google.com/forms/d/e/1FAIpQLSdS02mXhO6ICKltlsNbqrwOnIGCq7xDrR7MvNcuyeA0sWqhMA/viewform";
    private static final Pattern DETAILS = Pattern.compile(
        "(?s)(?:^|\\s*[-•]\\s*)(모집기간|교육일정|교육장소|모집대상|주요내용|참가비|참여혜택|문의)"
        + "\\s*[:：]\\s*(.*?)(?=\\s*[-•]\\s*(?:모집기간|교육일정|교육장소|모집대상|주요내용|참가비|참여혜택|문의)\\s*[:：]|$)");

    private final OpportunityRepository repository;
    private final HttpClient http = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(4))
        .followRedirects(HttpClient.Redirect.NEVER)
        .build();
    private final ConcurrentHashMap<String, CacheItem> cache = new ConcurrentHashMap<>();

    public PublicApplicationPreviewService(OpportunityRepository repository) {
        this.repository = repository;
    }

    public Map<String, Object> preview(long id) {
        Opportunity item = repository.findById(id).orElse(null);
        if (item == null) return Map.of("available", false);
        URI form = validFormUrl(item.getApplicationUrl());
        if (form == null && KNOWN_EXAMPLE_TITLE.equals(item.getTitle()))
            form = validFormUrl(KNOWN_EXAMPLE_FORM);
        if (form == null) return Map.of("available", false);
        String key = form.toString();
        CacheItem previous = cache.get(key);
        if (previous != null && previous.until().isAfter(Instant.now())) return previous.value();
        Map<String, Object> result;
        try {
            result = parsePublicForm(fetch(form), key);
        } catch (Exception ignored) {
            result = Map.of("available", false);
        }
        // Bounds memory usage even if many different public form URLs are encountered.
        if (cache.size() > 100) cache.clear();
        cache.put(key, new CacheItem(result, Instant.now().plus(
            Boolean.TRUE.equals(result.get("available")) ? CACHE_TTL : Duration.ofMinutes(20))));
        return result;
    }

    /**
     * Proxies only public form poster images through our own origin.
     * A browser may be unable to hotlink the image directly from Google Forms.
     */
    public Poster poster(long opportunityId) {
        Map<String, Object> info = preview(opportunityId);
        if (!(info.get("posterUrl") instanceof String candidate)
            || candidate.length() > 2048 || !isPublicFormImage(candidate)) return null;
        try {
            URI image = URI.create(candidate);
            for (int hop = 0; hop < 3; hop++) {
                if (!allowedPosterTarget(image)) return null;
                HttpRequest request = HttpRequest.newBuilder(image)
                    .timeout(Duration.ofSeconds(12))
                    .header("Accept", "image/jpeg,image/png,image/webp,image/gif")
                    .GET().build();
                HttpResponse<InputStream> response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
                try (InputStream input = response.body()) {
                    int status = response.statusCode();
                    if (status == 301 || status == 302 || status == 303
                        || status == 307 || status == 308) {
                        String location = response.headers().firstValue("Location").orElse("");
                        if (location.isBlank()) return null;
                        image = image.resolve(location);
                        continue;
                    }
                    if (status != 200) return null;
                    String type = response.headers().firstValue("Content-Type")
                        .orElse("").split(";")[0].trim().toLowerCase(java.util.Locale.ROOT);
                    if (!List.of("image/jpeg", "image/png", "image/webp", "image/gif").contains(type))
                        return null;
                    byte[] bytes = input.readNBytes(MAX_POSTER_BYTES + 1);
                    if (bytes.length == 0 || bytes.length > MAX_POSTER_BYTES) return null;
                    return new Poster(bytes, type);
                }
            }
        } catch (Exception ignored) {
            // The frontend displays a helpful placeholder when a public image is unavailable.
        }
        return null;
    }

    private static boolean allowedPosterTarget(URI uri) {
        if (!"https".equalsIgnoreCase(uri.getScheme())
            || uri.getUserInfo() != null || uri.getPort() != -1
            || uri.getHost() == null || uri.toString().length() > 2048) return false;
        String host = uri.getHost().toLowerCase(java.util.Locale.ROOT);
        return ("docs.google.com".equals(host) && uri.getPath().startsWith("/forms-images-rt/"))
            || (host.matches("lh[3-6]\\.googleusercontent\\.com") && uri.getPath().startsWith("/"));
    }

    public record Poster(byte[] bytes, String mediaType) {}

    static URI validFormUrl(String candidate) {
        if (candidate == null || candidate.length() > 1500) return null;
        try {
            URI input = URI.create(candidate.trim());
            if (!"https".equalsIgnoreCase(input.getScheme())
                || !"docs.google.com".equalsIgnoreCase(input.getHost())
                || input.getUserInfo() != null
                || !FORM_PATH.matcher(input.getPath()).matches()) return null;
            return URI.create("https://docs.google.com" + input.getPath());
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private String fetch(URI form) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(form)
            .timeout(Duration.ofSeconds(12))
            .header("Accept", "text/html")
            .GET().build();
        HttpResponse<InputStream> response = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
        try (InputStream input = response.body()) {
            if (response.statusCode() != 200 ||
                !response.headers().firstValue("Content-Type").orElse("").toLowerCase().contains("text/html"))
                throw new IllegalArgumentException("Public form unavailable");
            byte[] data = input.readNBytes(MAX_PAGE_BYTES + 1);
            if (data.length > MAX_PAGE_BYTES) throw new IllegalArgumentException("Public form too large");
            return new String(data, java.nio.charset.StandardCharsets.UTF_8);
        }
    }

    static Map<String, Object> parsePublicForm(String html, String sourceUrl) {
        Document doc = Jsoup.parse(html, sourceUrl);
        String description = headerDescription(doc);
        String image = doc.select("img[src]").stream()
            .map(element -> element.absUrl("src"))
            .filter(PublicApplicationPreviewService::isPublicFormImage)
            .findFirst().orElse("");
        if (description.isBlank() && image.isBlank()) return Map.of("available", false);
        List<Map<String, String>> sections = new ArrayList<>();
        Matcher matcher = DETAILS.matcher(description);
        int firstDetail = -1;
        while (matcher.find() && sections.size() < 10) {
            if (firstDetail == -1) firstDetail = matcher.start();
            String value = matcher.group(2).replaceAll("\\s+", " ").trim();
            if (!value.isBlank()) sections.add(Map.of("label", matcher.group(1), "text", clip(value, 900)));
        }
        String lead = firstDetail >= 0 ? description.substring(0, firstDetail).trim() : description;
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("available", true);
        result.put("source", "PUBLIC_GOOGLE_FORM");
        result.put("formUrl", sourceUrl);
        result.put("lead", clip(lead.replaceAll("\\s+", " ").trim(), 1100));
        result.put("sections", sections);
        result.put("posterUrl", image);
        return result;
    }

    private static String headerDescription(Document doc) {
        // Google Forms renders the public introduction separately from the questions.
        // Select the smallest visible container with the common announcement labels.
        String best = "";
        for (Element element : doc.select("div, p")) {
            String content = element.wholeText().replace('\u00a0', ' ').trim();
            if (content.length() < 70 || content.length() > 5500 ||
                (!content.contains("모집기간") && !content.contains("교육일정") &&
                 !content.contains("모집대상"))) continue;
            if (best.isEmpty() || content.length() < best.length()) best = content;
        }
        return best;
    }

    private static boolean isPublicFormImage(String value) {
        try {
            URI uri = URI.create(value);
            return "https".equalsIgnoreCase(uri.getScheme())
                && "docs.google.com".equalsIgnoreCase(uri.getHost())
                && uri.getPath().startsWith("/forms-images-rt/");
        } catch (IllegalArgumentException ignored) {
            return false;
        }
    }

    private static String clip(String value, int max) {
        return value.substring(0, Math.min(value.length(), max));
    }

    private record CacheItem(Map<String, Object> value, Instant until) {}
}
