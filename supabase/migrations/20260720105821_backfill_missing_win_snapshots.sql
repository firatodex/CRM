-- Backfill wins_today and win_points_removed for dates where we have a snapshot but missed the win
UPDATE pipeline_snapshots SET wins_today = 1, win_points_removed = 24
WHERE snapshot_date = '2026-07-15' AND wins_today = 0;

UPDATE pipeline_snapshots SET wins_today = 1, win_points_removed = 24
WHERE snapshot_date = '2026-07-13' AND wins_today = 0;

-- Check if those snapshot rows exist
SELECT snapshot_date, wins_today, win_points_removed FROM pipeline_snapshots 
WHERE snapshot_date IN ('2026-07-13','2026-07-14','2026-07-15','2026-07-16')
ORDER BY snapshot_date;