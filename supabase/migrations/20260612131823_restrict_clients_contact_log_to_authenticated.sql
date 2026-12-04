
drop policy if exists "allow all" on public.clients;
drop policy if exists "Allow all on contact_log" on public.contact_log;

create policy "authenticated_full_access_clients"
on public.clients
for all
to authenticated
using (true)
with check (true);

create policy "authenticated_full_access_contact_log"
on public.contact_log
for all
to authenticated
using (true)
with check (true);
