package com.campus.link.controller;
import com.campus.link.service.*;
import com.fasterxml.jackson.databind.JsonNode;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
@RestController @RequestMapping("/api/admin/feed") @RequiredArgsConstructor public class FeedController {
 private final ActivityFeedService feed; private final CommunityService service;
 @GetMapping public Object status(Authentication a){service.admin(a);return feed.status();}
 @PostMapping("/sync") public Object sync(Authentication a){service.admin(a);return feed.sync();}
 @PostMapping("/import") public Object importItems(@RequestBody JsonNode body,Authentication a){service.admin(a);return feed.importItems(body);}
}
