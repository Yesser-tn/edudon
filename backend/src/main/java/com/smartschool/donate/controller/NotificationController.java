package com.smartschool.donate.controller;

import com.smartschool.donate.dto.NotificationDTO;
import com.smartschool.donate.service.Traductions;
import com.smartschool.donate.service.NotificationService;
import com.smartschool.donate.service.UserService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/notifications")
public class NotificationController {

    private final NotificationService service;
    private final UserService userService;

    public NotificationController(NotificationService service, UserService userService) {
        this.service = service;
        this.userService = userService;
    }

    @GetMapping
    public List<NotificationDTO> getMyNotifications() {
        String langue = Traductions.courante();
        return service.getAll(userService.getCurrentUser()).stream().map(n -> NotificationDTO.of(n, langue)).toList();
    }

    @GetMapping("/count")
    public long count() {
        return service.countUnread(userService.getCurrentUser());
    }

    @PutMapping("/mark-all-read")
    public void markAllAsRead() {
        service.markAllAsRead(userService.getCurrentUser());
    }
    @PutMapping("/{id}/read")
    public void markRead(@PathVariable Long id) {
        service.markRead(id, userService.getCurrentUser());
    }

    @DeleteMapping("/{id}")
    public void deleteNotification(@PathVariable Long id) {
        service.deleteNotification(id, userService.getCurrentUser());
    }
}
