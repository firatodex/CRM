
update public.pipeline_snapshots
set win_points_removed = 8
where wins_today > 0 and win_points_removed = 0;
