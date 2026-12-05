package com.edudon.controller;

import java.util.List;

import org.springframework.web.bind.annotation.*;

import com.edudon.dto.ChatDTO;
import com.edudon.dto.MeetingDTO;
import com.edudon.model.Chat;
import com.edudon.model.User;
import com.edudon.service.ChatService;
import com.edudon.service.MessageService;
import com.edudon.service.RemerciementService;
import com.edudon.service.UserService;

@RestController
@RequestMapping("/chats")
public class ChatController {

    private final ChatService chatService;
    private final UserService userService;
    private final MessageService messageService;
    private final RemerciementService remerciementService;
    private final com.edudon.security.RateLimiter limiter;
    private final com.edudon.service.RemiseService remiseService;

    public ChatController(ChatService chatService, UserService userService, MessageService messageService,
                          RemerciementService remerciementService,
                          com.edudon.security.RateLimiter limiter,
                          com.edudon.service.RemiseService remiseService) {
        this.chatService = chatService;
        this.userService = userService;
        this.messageService = messageService;
        this.remerciementService = remerciementService;
        this.limiter = limiter;
        this.remiseService = remiseService;
    }

    private ChatDTO toDto(Chat chat, User viewer) {
        return ChatDTO.of(chat, messageService.getLastMessage(chat).orElse(null),
            remerciementService.forDemande(chat.getDemande()).orElse(null),
            messageService.countUnread(chat, viewer));
    }

    @GetMapping("/demande/{demandeId}")
    public ChatDTO getChatByDemande(@PathVariable Long demandeId) {
        User currentUser = userService.getCurrentUser();
        Chat chat = chatService.getByDemandeIdFor(demandeId, currentUser);
        return toDto(chat, currentUser);
    }

    @GetMapping("/my")
    public List<ChatDTO> getMyChats() {
        User currentUser = userService.getCurrentUser();
        return chatService.getUserChats(currentUser).stream()
            .map(chat -> toDto(chat, currentUser))
            .sorted((a, b) -> b.lastMessageAt().compareTo(a.lastMessageAt()))
            .toList();
    }

    /** Total unread messages across the user's conversations (menu badge). */
    @GetMapping("/non-lus")
    public java.util.Map<String, Long> unreadTotal() {
        User me = userService.getCurrentUser();
        long total = chatService.getUserChats(me).stream().mapToLong(c -> messageService.countUnread(c, me)).sum();
        return java.util.Map.of("total", total);
    }

    /** Reading the conversation marks it read (the screen only polls while visible). */
    @GetMapping("/{chatId}/messages")
    public List<ChatDTO.MessageView> getMessages(@PathVariable Long chatId) {
        User me = userService.getCurrentUser();
        Chat chat = chatService.getForParticipant(chatId, me);
        if (messageService.countUnread(chat, me) > 0) {   // write only when something new arrived
            chatService.markRead(chat, me);
        }
        java.time.LocalDateTime autre = chat.luJusquaAutre(me);
        return messageService.getMessages(chat).stream().map(m -> ChatDTO.MessageView.of(m, autre)).toList();
    }

    @PostMapping("/{chatId}/messages")
    public ChatDTO.MessageView sendMessage(@PathVariable Long chatId, @RequestBody String content) {
        User currentUser = userService.getCurrentUser();
        Chat chat = chatService.getForParticipant(chatId, currentUser);
        if (!ChatService.isOpen(chat)) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN,
                "Vous pouvez écrire seulement quand le donateur a accepté la demande.");
        }
        limiter.check("message:" + currentUser.getId(), 20, java.time.Duration.ofMinutes(1));
        ChatDTO.MessageView sent = ChatDTO.MessageView.of(messageService.sendMessage(chat, currentUser, content));
        chatService.markRead(chat, currentUser);   // replying means you have read the thread
        return sent;
    }

    @PutMapping("/{chatId}/confirmer-remise")
    public ChatDTO confirmHandover(@PathVariable Long chatId) {
        User currentUser = userService.getCurrentUser();
        Chat chat = chatService.confirmHandover(chatService.getForParticipant(chatId, currentUser), currentUser);
        return toDto(chat, currentUser);
    }

    /** Either person cancels an accepted handover that nobody confirmed yet: the item is available again. */
    @PutMapping("/{chatId}/annuler-remise")
    public ChatDTO cancelHandover(@PathVariable Long chatId) {
        User currentUser = userService.getCurrentUser();
        limiter.check("annuler-remise:" + currentUser.getId(), 10, java.time.Duration.ofHours(1));
        Chat chat = remiseService.annuler(chatService.getForParticipant(chatId, currentUser), currentUser);
        return toDto(chat, currentUser);
    }

    // ── Handover location: opt-in, visible only to the two participants ─────

    @GetMapping("/{chatId}/positions")
    public MeetingDTO getPositions(@PathVariable Long chatId) {
        User me = userService.getCurrentUser();
        return chatService.getMeeting(chatService.getForParticipant(chatId, me), me);
    }

    @PutMapping("/{chatId}/positions")
    public MeetingDTO sharePosition(@PathVariable Long chatId, @RequestBody java.util.Map<String, Double> body) {
        User me = userService.getCurrentUser();
        Chat chat = chatService.getForParticipant(chatId, me);
        return chatService.sharePosition(chat, me, body == null ? null : body.get("lat"), body == null ? null : body.get("lng"));
    }

    @DeleteMapping("/{chatId}/positions")
    public MeetingDTO clearPosition(@PathVariable Long chatId) {
        User me = userService.getCurrentUser();
        return chatService.clearPosition(chatService.getForParticipant(chatId, me), me);
    }

    @DeleteMapping("/{chatId}/hide")
    public void hideConversation(@PathVariable Long chatId) {
        User currentUser = userService.getCurrentUser();
        Chat chat = chatService.getForParticipant(chatId, currentUser);
        chatService.hideChatForUser(chat, currentUser);
    }
}
