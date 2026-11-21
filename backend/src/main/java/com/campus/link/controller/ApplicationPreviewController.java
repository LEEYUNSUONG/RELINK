package com.campus.link.controller;

import com.campus.link.service.PublicApplicationPreviewService;
import java.util.Map;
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
}
