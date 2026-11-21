package com.campus.link.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

/** One provider-specific record pointing to a single public opportunity. */
@Entity
@Table(name = "opportunity_sources", indexes = @Index(name = "idx_opportunity_sources_opportunity", columnList = "opportunityId"))
@Data @NoArgsConstructor
public class OpportunitySource {
    @Id @Column(length = 200) private String sourceKey;
    @Column(nullable = false) private Long opportunityId;
    @Column(length = 255) private String sourceUrl;
    private LocalDateTime collectedAt = LocalDateTime.now();
}
