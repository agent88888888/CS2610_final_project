-- Store owned buildings as { "building_id": count } objects.
ALTER TABLE kingdoms DROP CONSTRAINT IF EXISTS kingdoms_buildings_check;

UPDATE kingdoms
SET buildings = COALESCE(
  (
    SELECT jsonb_object_agg(building_id, building_count)
    FROM (
      SELECT building_id, COUNT(*) AS building_count
      FROM jsonb_array_elements_text(kingdoms.buildings) AS owned(building_id)
      GROUP BY building_id
    ) AS counts
  ),
  '{}'::jsonb
)
WHERE jsonb_typeof(buildings) = 'array';

ALTER TABLE kingdoms
  ALTER COLUMN buildings SET DEFAULT '{}'::jsonb,
  ADD CONSTRAINT kingdoms_buildings_check
    CHECK (jsonb_typeof(buildings) = 'object');
