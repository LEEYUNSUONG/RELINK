package com.campus.link.service;

import com.campus.link.entity.Opportunity;
import com.campus.link.entity.OpportunitySource;
import com.campus.link.repo.OpportunityRepository;
import com.campus.link.repo.OpportunitySourceRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Regression tests: a second provider must not create a second visible notice. */
class ActivityFeedServiceTest {
    private final OpportunityRepository opportunities = mock(OpportunityRepository.class);
    private final OpportunitySourceRepository sources = mock(OpportunitySourceRepository.class);
    private final ObjectMapper json = new ObjectMapper();
    private final List<Opportunity> storedOpportunities = new ArrayList<>();
    private final List<OpportunitySource> storedSources = new ArrayList<>();
    private final AtomicLong ids = new AtomicLong();
    private final ActivityFeedService service;

    ActivityFeedServiceTest() {
        when(opportunities.findAll()).thenAnswer(invocation -> new ArrayList<>(storedOpportunities));
        when(sources.findAll()).thenAnswer(invocation -> new ArrayList<>(storedSources));
        when(opportunities.save(any(Opportunity.class))).thenAnswer(invocation -> {
            Opportunity item = invocation.getArgument(0);
            if (item.getId() == null) item.setId(ids.incrementAndGet());
            if (!storedOpportunities.contains(item)) storedOpportunities.add(item);
            return item;
        });
        when(sources.save(any(OpportunitySource.class))).thenAnswer(invocation -> {
            OpportunitySource source = invocation.getArgument(0);
            storedSources.removeIf(old -> old.getSourceKey().equals(source.getSourceKey()));
            storedSources.add(source);
            return source;
        });
        service = new ActivityFeedService(opportunities, sources, json, "", "", "", "");
    }

    private String feed(String firstId, String firstDeadline, String secondId, String secondDeadline) {
        return """
            {"items":[
              {"sourceId":"%s","country":"KR","title":"2027 교내 창업 공모전",
               "type":"공모전","summary":"대학생 창업 아이디어 모집","deadline":"%s",
               "sourceUrl":"https://first.example/notice/1","host":"캠퍼스 창업센터"},
              {"sourceId":"%s","country":"KR","title":"2027 교내 창업공모전",
               "type":"공모전","summary":"창업팀 선발","deadline":"%s",
               "sourceUrl":"https://second.example/events/77","host":"캠퍼스창업센터"}
            ]}
            """.formatted(firstId, firstDeadline, secondId, secondDeadline);
    }

    @Test
    void combinesDifferentProviderIdsAndRetainsBothAliases() throws Exception {
        Map<String, Object> result = service.importItems(json.readTree(
            feed("first:1", "2027-05-30", "second:77", "2027-05-30")));
        assertThat(result).containsEntry("added", 1).containsEntry("merged", 1);
        assertThat(storedOpportunities).hasSize(1);
        assertThat(storedSources).hasSize(2);
        assertThat(storedSources).extracting(OpportunitySource::getOpportunityId)
            .containsOnly(storedOpportunities.get(0).getId());
        assertThat(storedOpportunities.get(0).getSummary()).isEqualTo("대학생 창업 아이디어 모집");
    }

    @Test
    void keepsDifferentDeadlinesAsSeparateNotices() throws Exception {
        Map<String, Object> result = service.importItems(json.readTree(
            feed("first:1", "2027-05-30", "second:77", "2027-06-30")));
        assertThat(result).containsEntry("added", 2).containsEntry("merged", 0);
        assertThat(storedOpportunities).hasSize(2);
    }

    @Test
    void subsequentImportsUpdateOneCanonicalNotice() throws Exception {
        String payload = feed("first:1", "2027-05-30", "second:77", "2027-05-30");
        service.importItems(json.readTree(payload));
        Map<String, Object> repeat = service.importItems(json.readTree(payload));
        assertThat(repeat).containsEntry("added", 0).containsEntry("merged", 0)
            .containsEntry("updated", 2);
        assertThat(storedOpportunities).hasSize(1);
        assertThat(storedSources).hasSize(2);
    }
    @Test
    void keepsApplicationPeriodAndProviderDetailsAcrossRepeatedSync() throws Exception {
        String payload = """
            {"items":[{
              "sourceId":"kstartup:179411","country":"KR",
              "title":"AI 활용 콘텐츠 아이디어 캠프","type":"대외활동",
              "summary":"참가자를 모집합니다",
              "startDate":"2027-11-10","deadline":"2027-11-23",
              "sourceUrl":"https://provider.example/announcement",
              "applicationUrl":"https://forms.example/apply",
              "detailsJson":"[{\\\"label\\\":\\\"지원 내용\\\",\\\"text\\\":\\\"무료 교육\\\"}]"
            }]}
            """;
        service.importItems(json.readTree(payload));
        service.importItems(json.readTree(payload));
        var stored = storedOpportunities.get(0);
        assertThat(stored.getStartDate()).isEqualTo(java.time.LocalDate.of(2027, 11, 10));
        assertThat(stored.getApplicationUrl()).isEqualTo("https://forms.example/apply");
        assertThat(stored.getDetailsJson()).contains("무료 교육");
    }
}
