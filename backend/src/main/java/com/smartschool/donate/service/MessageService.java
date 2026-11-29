package com.smartschool.donate.service;

import java.time.LocalDateTime;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;

import com.smartschool.donate.model.Chat;
import com.smartschool.donate.model.Message;
import com.smartschool.donate.model.User;
import com.smartschool.donate.repository.MessageRepository;

@Service
public class MessageService {

    public static final int MAX_LENGTH = 2000;

    private final MessageRepository messageRepository;

    public MessageService(MessageRepository messageRepository) {
        this.messageRepository = messageRepository;
    }

    public List<Message> getMessages(Chat chat) {
        return messageRepository.findByChatOrderByCreatedAtAsc(chat);
    }

    public Optional<Message> getLastMessage(Chat chat) {
        return messageRepository.findTopByChatOrderByCreatedAtDesc(chat);
    }

    /** Messages from the other participant this user has not seen yet. */
    public long countUnread(Chat chat, User user) {
        LocalDateTime lu = chat.luJusquaPour(user);
        return lu == null
            ? messageRepository.countByChatAndSender_IdNot(chat, user.getId())
            : messageRepository.countByChatAndSender_IdNotAndCreatedAtAfter(chat, user.getId(), lu);
    }

    public Message sendMessage(Chat chat, User sender, String content) {
        String text = InputValidator.required(content, "Le message", MAX_LENGTH);
        Message m = new Message();
        m.setChat(chat);
        m.setSender(sender);
        m.setContent(text);
        return messageRepository.save(m);
    }

    public void deleteConversation(Chat chat) {
        messageRepository.deleteByChat(chat);
    }
}
