
WITH ranked AS (
  SELECT id,
    ROW_NUMBER() OVER (ORDER BY updated_at ASC) AS rn
  FROM clients
  WHERE stage = 'dead'
  AND updated_at < '2026-06-15T00:00:00+05:30'
)
UPDATE clients
SET 
  stage = 'contacted',
  next_action = 'Revival call — previously marked dead, give another shot',
  next_action_due = CASE
    WHEN rn <= 28 THEN '2026-07-06'::date
    WHEN rn <= 55 THEN '2026-07-07'::date
    WHEN rn <= 82 THEN '2026-07-08'::date
    WHEN rn <= 109 THEN '2026-07-09'::date
    ELSE '2026-07-10'::date
  END,
  updated_at = NOW()
FROM ranked
WHERE clients.id = ranked.id;
