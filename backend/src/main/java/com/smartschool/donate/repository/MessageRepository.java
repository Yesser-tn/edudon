package com.smartschool.donate.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.transaction.annotation.Transactional;

import com.smartschool.donate.model.Chat;
import com.smartschool.donate.model.Message;

public interface MessageRepository extends JpaRepository<Message, Long> {

    List<Message> findByChatOrderByCreatedAtAsc(Chat chat);

    Optional<Message> findTopByChatOrderByCreatedAtDesc(Chat chat);
    long countByChatAndSender_IdNot(Chat chat, Long senderId);
    long countByChatAndSender_IdNotAndCreatedAtAfter(Chat chat, Long senderId, java.time.LocalDateTime after);

    @org.springframework.data.jpa.repository.Query(
        "select distinct m.chat from Message m where m.createdAt between :from and :to")
    List<Chat> findChatsWithMessagesBetween(@org.springframework.data.repository.query.Param("from") java.time.LocalDateTime from,
                                            @org.springframework.data.repository.query.Param("to") java.time.LocalDateTime to);

    @Transactional
    void deleteByChat(Chat chat);
}
