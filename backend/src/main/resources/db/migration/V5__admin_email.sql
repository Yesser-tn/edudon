-- The default admin used an address on a domain that is not ours: a password reset would have
-- gone to strangers. Only that default is replaced, and only if the new one is free.
UPDATE users SET email = 'admin@edudon.local'
WHERE email = 'admin@madrasa.com'
  AND NOT EXISTS (SELECT 1 FROM users u WHERE lower(u.email) = 'admin@edudon.local');
