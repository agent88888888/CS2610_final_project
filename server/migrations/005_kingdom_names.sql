ALTER TABLE kingdoms ADD COLUMN name VARCHAR(80);

UPDATE kingdoms SET name = 'Kingdom ' || id;

ALTER TABLE kingdoms ALTER COLUMN name SET NOT NULL;
