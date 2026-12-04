CREATE TABLE final_step_clients (
  client_id uuid PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
  added_at timestamptz DEFAULT now()
);

ALTER TABLE final_step_clients ENABLE ROW LEVEL SECURITY;

CREATE POLICY authenticated_full_access_final_step_clients ON final_step_clients
  FOR ALL TO authenticated USING (true) WITH CHECK (true);