package com.edudon.controller;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Optional;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.UriUtils;

import com.edudon.service.MiniatureService;

import jakarta.servlet.http.HttpServletRequest;

/**
 * GET /public/miniature?src=/uploads/dons/x.jpg&w=400 — a small JPEG of an uploaded photo.
 * The photos are public already; this only serves them lighter. When no smaller copy makes
 * sense (photo already small, format not readable here), it points to the original.
 */
@RestController
@RequestMapping("/public")
public class MiniatureController {

    private final MiniatureService miniatureService;

    public MiniatureController(MiniatureService miniatureService) {
        this.miniatureService = miniatureService;
    }

    @GetMapping("/miniature")
    public ResponseEntity<Resource> miniature(@RequestParam String src, @RequestParam("w") int largeur,
                                              HttpServletRequest request) {
        Optional<Path> copie = miniatureService.miniature(src, largeur);
        if (copie.isEmpty()) {
            return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(request.getContextPath() + UriUtils.encodePath(src, StandardCharsets.UTF_8)))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(1)).cachePublic())
                .build();
        }
        // File names are unique and a photo is never edited in place: the copy can be kept for good.
        return ResponseEntity.ok()
            .contentType(MediaType.IMAGE_JPEG)
            .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
            .body(new FileSystemResource(copie.get()));
    }
}
