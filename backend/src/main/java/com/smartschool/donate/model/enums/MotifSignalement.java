package com.smartschool.donate.model.enums;

/** Why a member reports a don. */
public enum MotifSignalement {
    PHOTO_TROMPEUSE,       // the photo does not show the item described
    ARTICLE_NON_SCOLAIRE,  // not a school item
    CONTENU_INAPPROPRIE,   // offensive or shocking content
    ARNAQUE,               // suspected scam (asks for money, fake profile…)
    AUTRE
}
