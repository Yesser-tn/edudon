-- An accepted handover can now be cancelled, and one that stalls is followed up.

-- 1. When the donor accepted, and which follow-ups were already sent (each is sent once).
ALTER TABLE chats
  ADD COLUMN accepted_at timestamp(6) without time zone,
  ADD COLUMN relance_remise_at timestamp(6) without time zone,
  ADD COLUMN liberation_proposee_at timestamp(6) without time zone,
  ADD COLUMN relance_confirmation_at timestamp(6) without time zone;

-- 2. Requests closed only because the item went to someone else: they reopen if that handover is cancelled.
ALTER TABLE demandes ADD COLUMN fermee_par_attribution boolean NOT NULL DEFAULT false;

-- Handovers already under way start their clock today, so the first run does not email everyone at once.
UPDATE chats c SET accepted_at = now()
  FROM demandes d
 WHERE c.demande_id = d.id AND d.statut = 'APPROUVEE' AND c.completed_at IS NULL;
