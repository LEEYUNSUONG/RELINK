package com.campus.link.controller;

import com.campus.link.service.PublicApplicationPreviewService;
import java.util.Map;
import java.time.Duration;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ApplicationPreviewController {
    private final PublicApplicationPreviewService previews;

    public ApplicationPreviewController(PublicApplicationPreviewService previews) {
        this.previews = previews;
    }

    @GetMapping("/opportunities/{id}/registration-preview")
    public Map<String, Object> publicRegistrationPreview(@PathVariable long id) {
        return previews.preview(id);
    }

    @GetMapping("/opportunities/{id}/poster")
    public ResponseEntity<byte[]> publicPoster(@PathVariable long id) {
        PublicApplicationPreviewService.Poster poster = previews.poster(id);
        if (poster == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(poster.mediaType()))
            .cacheControl(CacheControl.maxAge(Duration.ofMinutes(30)).cachePublic())
            .body(poster.bytes());
    }
}
