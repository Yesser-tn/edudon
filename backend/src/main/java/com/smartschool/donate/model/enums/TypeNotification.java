package com.smartschool.donate.model.enums;

/** What a notification is about: drives its icon and colour in the notification centre. */
public enum TypeNotification {
    DEMANDE,        // a family asked for one of my dons
    ACCEPTEE,       // my request was accepted / a donor answered my need
    REFUSEE,        // my request was closed (not retained, item gone…)
    REMISE,         // handover steps
    MERCI,          // a thank-you note
    MATCH,          // a new don matches my need
    DISPONIBILITE,  // please confirm my don is still available
    MODERATION,     // reports and admin decisions
    INFO
}
