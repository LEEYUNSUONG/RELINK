package com.campus.link.service;

import com.campus.link.entity.Opportunity;
import com.campus.link.entity.OpportunitySource;
import com.campus.link.repo.OpportunityRepository;
import com.campus.link.repo.OpportunitySourceRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.net.http.*;
import java.text.Normalizer;
import java.time.*;
import java.util.*;
import static com.campus.link.controller.ApiErrors.FieldError;

/** Imports explicitly authorized, normalized JSON feeds. No scraping or built-in provider credentials. */
@Service
public class ActivityFeedService {
    private final OpportunityRepository repository;
    private CommunityService community;
    private com.campus.link.repo.UserRepository users;

    @org.springframework.beans.factory.annotation.Autowired
    void configureNotices(CommunityService community, com.campus.link.repo.UserRepository users) {
        this.community = community;
        this.users = users;
    }
    private final OpportunitySourceRepository sourceRepository;
    private final ObjectMapper json;
    private final String url, token, feedsJson, kstartupKey;
    private final HttpClient http = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(5))
        .followRedirects(HttpClient.Redirect.NEVER)
        .build();
    private volatile Map<String, Object> status = Map.of("state", "NOT_RUN");

    public ActivityFeedService(
        OpportunityRepository repository,
        OpportunitySourceRepository sourceRepository,
        ObjectMapper json,
        @Value("${ACTIVITY_FEED_URL:}") String url,
        @Value("${ACTIVITY_FEED_TOKEN:}") String token,
        @Value("${ACTIVITY_FEEDS_JSON:}") String feedsJson,
        @Value("${KSTARTUP_API_KEY:}") String kstartupKey
    ) {
        this.repository = repository;
        this.sourceRepository = sourceRepository;
        this.json = json;
        this.url = url;
        this.token = token;
        this.feedsJson = feedsJson;
        this.kstartupKey = kstartupKey;
    }

    public Map<String, Object> status() {
        return Map.of("configured", !url.isBlank() || !feedsJson.isBlank() || !kstartupKey.isBlank(), "lastRun", status);
    }

    @Scheduled(fixedDelayString = "${ACTIVITY_FEED_INTERVAL_MS:21600000}", initialDelay = 60000)
    public void scheduled() {
        if (!url.isBlank() || !feedsJson.isBlank() || !kstartupKey.isBlank()) {
            try { sync(); } catch (Exception ignored) { /* visible in status() */ }
        }
    }

    /** A single feed remains supported; multi-feed configuration keeps credentials per source. */
    private List<FeedSpec> sources() {
        if (feedsJson.isBlank()) {
            if (url.isBlank()) throw new FieldError("feed", "외부 공고 데이터 공급 주소가 설정되지 않았습니다.", 503);
            return List.of(new FeedSpec(url, token));
        }
        try {
            JsonNode list = json.readTree(feedsJson);
            if (!list.isArray() || list.isEmpty() || list.size() > 8)
                throw new IllegalArgumentException("Expected 1-8 feeds");
            List<FeedSpec> specs = new ArrayList<>();
            for (JsonNode n : list) {
                String feedUrl = n.path("url").asText("").trim();
                String feedToken = n.path("token").asText("");
                URI uri = URI.create(feedUrl);
                if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null)
                    throw new IllegalArgumentException("HTTPS URL required");
                specs.add(new FeedSpec(feedUrl, feedToken));
            }
            return specs;
        } catch (Exception e) {
            throw new FieldError("feed", "ACTIVITY_FEEDS_JSON 설정을 확인해주세요. HTTPS 주소를 포함한 JSON 배열이어야 합니다.", 503);
        }
    }

    public synchronized Map<String, Object> sync() {
        List<FeedSpec> feeds = url.isBlank() && feedsJson.isBlank() ? List.of() : sources();
        if (feeds.isEmpty() && kstartupKey.isBlank())
            throw new FieldError("feed", "공고 API 주소 또는 KSTARTUP_API_KEY가 설정되지 않았습니다.", 503);
        int added = 0, updated = 0, merged = 0, skipped = 0, succeeded = 0, failed = 0;
        for (FeedSpec feed : feeds) {
            try {
                JsonNode response = fetch(feed);
                Map<String, Object> result = importItems(response);
                added += (int) result.get("added");
                updated += (int) result.get("updated");
                merged += (int) result.get("merged");
                skipped += (int) result.get("skipped");
                succeeded++;
            } catch (Exception ignored) {
                failed++;
            }
        }
        if (!kstartupKey.isBlank()) {
            try {
                JsonNode converted = fetchKStartup();
                Map<String, Object> result = importItems(converted);
                added += (int) result.get("added");
                updated += (int) result.get("updated");
                merged += (int) result.get("merged");
                skipped += (int) result.get("skipped");
                succeeded++;
            } catch (Exception ignored) {
                failed++;
            }
        }
        Map<String, Object> result = Map.of(
            "added", added, "updated", updated, "merged", merged,
            "skipped", skipped, "succeededFeeds", succeeded, "failedFeeds", failed);
        status = Map.of("state", failed == 0 ? "OK" : succeeded > 0 ? "PARTIAL" : "ERROR",
            "time", Instant.now().toString(), "result", result);
        if (succeeded == 0)
            throw new FieldError("feed", "공고 수집에 실패했습니다. 공급 주소·인증·응답 형식을 확인해주세요.", 502);
        return result;
    }

    /** K-Startup official data.go.kr API (dataset 15125364), authenticated via query serviceKey. */
    private JsonNode fetchKStartup() throws Exception {
        String endpoint = "https://apis.data.go.kr/B552735/kisedKstartupService01/getAnnouncementInformation01";
        String uri = endpoint + "?serviceKey=" + URLEncoder.encode(kstartupKey, StandardCharsets.UTF_8)
            + "&page=1&perPage=100&returnType=json";
        JsonNode providerJson = fetch(new FeedSpec(uri, ""));
        return KStartupActivityAdapter.normalize(providerJson, json);
    }

    private JsonNode fetch(FeedSpec feed) throws Exception {
        URI uri = URI.create(feed.url());
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null)
            throw new IllegalArgumentException("HTTPS required");
        var request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(20))
            .header("Accept", "application/json");
        if (!feed.token().isBlank()) request.header("Authorization", "Bearer " + feed.token());
        var response = http.send(request.GET().build(), HttpResponse.BodyHandlers.ofInputStream());
        byte[] bytes;
        try (var input = response.body()) { bytes = input.readNBytes(2_000_001); }
        if (response.statusCode() != 200 || bytes.length > 2_000_000)
            throw new IllegalArgumentException("Bad feed response");
        return json.readTree(bytes);
    }

    /**
     * Each provider ID becomes an alias. Exact same title + deadline + type + host
     * (or identical original URL) points to one Opportunity ID, preserving bookmarks.
     * Similar titles alone are NOT enough to merge distinct notices.
     */
    public synchronized Map<String, Object> importItems(JsonNode root) {
        JsonNode list = root.path("items");
        if (!list.isArray() || list.size() > 500)
            throw new FieldError("items", "items 배열은 최대 500개까지 가져올 수 있어요.");

        List<Opportunity> catalog = new ArrayList<>(repository.findAll());
        Map<String, OpportunitySource> aliases = new HashMap<>();
        for (OpportunitySource source : sourceRepository.findAll()) aliases.put(source.getSourceKey(), source);
        int added = 0, updated = 0, merged = 0, skipped = 0;

        for (JsonNode n : list) {
            if (!"KR".equals(n.path("country").asText(""))) { skipped++; continue; }
            String key = n.path("sourceId").asText("").trim();
            String title = n.path("title").asText("").trim();
            String type = n.path("type").asText("").trim();
            String summary = n.path("summary").asText("").trim();
            String link = n.path("sourceUrl").asText("").trim();
            LocalDate deadline;
            try { deadline = LocalDate.parse(n.path("deadline").asText("")); }
            catch (Exception e) { skipped++; continue; }
            if (key.isBlank() || key.length() > 200 || title.isBlank() || title.length() > 100 ||
                summary.isBlank() || summary.length() > 3000 ||
                !List.of("공모전", "대외활동", "이벤트").contains(type) ||
                !link.matches("https://[^\\s]+") || link.length() > 255) {
                skipped++; continue;
            }

            OpportunitySource alias = aliases.get(key);
            Long aliasedId = alias == null ? null : alias.getOpportunityId();
            Opportunity opportunity = alias == null ? null : catalog.stream()
                .filter(o -> Objects.equals(o.getId(), aliasedId))
                .findFirst().orElse(null);
            boolean primary = false;
            boolean newAlias = alias == null;

            // Backward compatibility: old imported rows already have sourceKey, but no alias row.
            if (opportunity == null) {
                opportunity = catalog.stream().filter(o -> key.equals(o.getSourceKey()))
                    .findFirst().orElse(null);
                primary = opportunity != null;
            } else {
                primary = key.equals(opportunity.getSourceKey());
            }

            if (opportunity == null) {
                opportunity = catalog.stream()
                    .filter(o -> sameNotice(o, title, type, deadline, text(n, "host"), link))
                    .findFirst().orElse(null);
                if (opportunity != null) {
                    fillMissing(opportunity, n);
                    opportunity.setCollectedAt(LocalDateTime.now());
                    opportunity = repository.save(opportunity);
                    merged++;
                } else {
                    opportunity = new Opportunity();
                    opportunity.setSourceKey(key);
                    apply(opportunity, n, title, type, summary, link, deadline);
                    opportunity = repository.save(opportunity);
                    catalog.add(opportunity);
                    added++;
                    if (community != null && users != null)
                        community.activityNotices(opportunity, users.findByStatus("ACTIVE"));
                }
            } else if (primary) {
                apply(opportunity, n, title, type, summary, link, deadline);
                opportunity = repository.save(opportunity);
                updated++;
            } else {
                fillMissing(opportunity, n);
                opportunity.setCollectedAt(LocalDateTime.now());
                opportunity = repository.save(opportunity);
                if (newAlias) merged++; else updated++;
            }

            if (alias == null) alias = new OpportunitySource();
            alias.setSourceKey(key);
            alias.setOpportunityId(opportunity.getId());
            alias.setSourceUrl(link);
            alias.setCollectedAt(LocalDateTime.now());
            aliases.put(key, sourceRepository.save(alias));
        }
        return Map.of("added", added, "updated", updated, "merged", merged, "skipped", skipped);
    }

    private void apply(Opportunity o, JsonNode n, String title, String type, String summary, String link, LocalDate deadline) {
        o.setTitle(title); o.setType(type); o.setSummary(summary); o.setSourceUrl(link);
        o.setDeadline(deadline); o.setCountry("KR");
        o.setStartDate(date(n, "startDate"));
        o.setApplicationUrl(url(n, "applicationUrl"));
        o.setImageUrl(url(n, "imageUrl"));
        o.setDetailsJson(details(n));
        o.setField(text(n, "field")); o.setSubfield(text(n, "subfield"));
        o.setHost(text(n, "host")); o.setTarget(text(n, "target"));
        o.setRegion(text(n, "region")); o.setRelatedDepartment(text(n, "relatedDepartment"));
        o.setSkills(text(n, "skills")); o.setCollectedAt(LocalDateTime.now());
    }

    /** Secondary feeds may supply missing fields, but cannot overwrite the canonical source. */
    private void fillMissing(Opportunity o, JsonNode n) {
        if (o.getStartDate() == null) o.setStartDate(date(n, "startDate"));
        if (blank(o.getApplicationUrl())) o.setApplicationUrl(url(n, "applicationUrl"));
        if (blank(o.getImageUrl())) o.setImageUrl(url(n, "imageUrl"));
        if (blank(o.getDetailsJson())) o.setDetailsJson(details(n));
        if (blank(o.getField())) o.setField(text(n, "field"));
        if (blank(o.getSubfield())) o.setSubfield(text(n, "subfield"));
        if (blank(o.getHost())) o.setHost(text(n, "host"));
        if (blank(o.getTarget())) o.setTarget(text(n, "target"));
        if (blank(o.getRegion())) o.setRegion(text(n, "region"));
        if (blank(o.getRelatedDepartment())) o.setRelatedDepartment(text(n, "relatedDepartment"));
        if (blank(o.getSkills())) o.setSkills(text(n, "skills"));
    }

    private boolean sameNotice(Opportunity o, String title, String type, LocalDate deadline, String host, String link) {
        if (!Objects.equals(o.getType(), type) || !Objects.equals(o.getDeadline(), deadline) ||
            !normalize(o.getTitle()).equals(normalize(title))) return false;
        String normalizedHost = normalize(host);
        boolean sameHost = !normalizedHost.isBlank() && normalizedHost.equals(normalize(o.getHost()));
        boolean sameLink = !blank(o.getSourceUrl()) && o.getSourceUrl().trim().equals(link);
        return sameHost || sameLink;
    }

    private boolean blank(String value) { return value == null || value.isBlank(); }

    private String normalize(String value) {
        if (blank(value)) return "";
        return Normalizer.normalize(value, Normalizer.Form.NFKC)
            .toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]", "");
    }

    private String text(JsonNode n, String key) {
        String value = n.path(key).asText("").trim();
        return value.substring(0, Math.min(value.length(), 100));
    }

    private LocalDate date(JsonNode n, String key) {
        try { return LocalDate.parse(n.path(key).asText("")); }
        catch (Exception ignored) { return null; }
    }

    private String url(JsonNode n, String key) {
        String value = n.path(key).asText("").trim();
        return value.length() <= 255 && value.matches("https://[^\\s]+") ? value : null;
    }

    private String details(JsonNode n) {
        String value = n.path("detailsJson").asText("").trim();
        if (value.isEmpty() || value.length() > 12000) return null;
        try {
            JsonNode sections = json.readTree(value);
            if (!sections.isArray() || sections.size() > 12) return null;
            for (JsonNode section : sections) {
                if (!section.path("label").isTextual() || !section.path("text").isTextual()
                    || section.path("label").asText().length() > 70
                    || section.path("text").asText().length() > 1501) return null;
            }
            return value;
        } catch (Exception ignored) { return null; }
    }

    private record FeedSpec(String url, String token) {}
}

