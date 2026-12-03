-- Rename the seeded brand values on sites created before the content became generic.
-- Both statements only touch a row that still holds the original seeded value, so anything a person
-- has edited is kept. Nothing is deleted.
UPDATE nda_templates SET name = 'Sample NDA Acknowledgement'
WHERE name = 'Mayfair NDA Acknowledgement' AND r2_key IS NULL;
UPDATE app_settings SET value_json = '"Sample Brokerage"'
WHERE key = 'site_name' AND value_json = '"Casinos of Mayfair"';
