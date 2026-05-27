-- StudyPal Module - Uninstall Script
--
-- WARNING: This script is MANUAL-ONLY. It is NEVER auto-run by the module
-- loader, enable hook, disable hook, or any API route. Run it yourself only
-- when you want to permanently remove this module's data.
--
-- Run from: Supabase Studio, pgweb, or psql
-- Drop in reverse foreign-key order (children before parents).

DROP TABLE IF EXISTS study_pal_chat_messages CASCADE;
DROP TABLE IF EXISTS study_pal_study_sessions CASCADE;
DROP TABLE IF EXISTS study_pal_assignments CASCADE;
