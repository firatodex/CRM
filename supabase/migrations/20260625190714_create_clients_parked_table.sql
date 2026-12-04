
CREATE TABLE clients_parked AS
SELECT * FROM clients WHERE 1=0;

ALTER TABLE clients_parked ADD COLUMN crm_score integer;
