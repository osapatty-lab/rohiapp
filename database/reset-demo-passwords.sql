-- Run this against an existing RohiApp/FaithFlow database to fix the demo user password hashes
-- Admin:  admin@faithflow.app  / Admin123!
-- User:   maya@faithflow.app   / Faith123!
-- User:   jordan@faithflow.app / Faith123!

UPDATE users
SET password_hash = '$2a$10$7S7E03BTJjUIcq9FBgSoDuxVW2RPGcDQ90DXDSBfNUsyifHLyKQDm'
WHERE email = 'admin@faithflow.app';

UPDATE users
SET password_hash = '$2a$10$p.FCztImsVVzKZzHKnFijOzuse/Zb/zVp..2FNBP7rNRvpw2RwNJe'
WHERE email IN ('maya@faithflow.app', 'jordan@faithflow.app');
