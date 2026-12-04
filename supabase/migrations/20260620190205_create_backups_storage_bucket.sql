
insert into storage.buckets (id, name, public)
values ('crm-backups', 'crm-backups', false)
on conflict (id) do nothing;

-- RLS for the bucket: only authenticated users (service role bypasses RLS
-- anyway, which is what the scheduled function will use) can read backups.
create policy "authenticated_read_backups"
on storage.objects for select
to authenticated
using (bucket_id = 'crm-backups');
