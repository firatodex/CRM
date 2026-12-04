
BEGIN;

-- Insert low-score leads (score < 7) into parked table with their score
INSERT INTO clients_parked
SELECT c.*, (
  CASE 
    WHEN LOWER(c.company) LIKE '%private limited%' OR LOWER(c.company) LIKE '%pvt%' THEN 4
    WHEN LOWER(c.company) LIKE '% limited%' THEN 3
    WHEN LOWER(c.company) LIKE '%llp%' THEN 2
    WHEN LOWER(c.company) LIKE '%enterprise%' THEN 1
    ELSE 0
  END
  +
  CASE 
    WHEN c.email IS NOT NULL AND c.email != ''
      AND LOWER(c.email) NOT LIKE '%gmail%' 
      AND LOWER(c.email) NOT LIKE '%yahoo%'
      AND LOWER(c.email) NOT LIKE '%hotmail%' THEN 2
    ELSE 0
  END
  +
  CASE 
    WHEN LOWER(c.notes) LIKE '%ahmedabad%' OR LOWER(c.notes) LIKE '%surat%' THEN 2
    WHEN LOWER(c.notes) LIKE '%vadodara%' OR LOWER(c.notes) LIKE '%rajkot%' 
      OR LOWER(c.notes) LIKE '%gandhinagar%' THEN 1
    ELSE 0
  END
  +
  CASE 
    WHEN LOWER(c.notes) LIKE '%floor%' OR LOWER(c.notes) LIKE '%plot%' 
      OR LOWER(c.notes) LIKE '%gidc%' OR LOWER(c.notes) LIKE '%office%' THEN 1
    ELSE 0
  END
) as crm_score
FROM clients c
WHERE stage = 'lead'
AND (
  CASE 
    WHEN LOWER(c.company) LIKE '%private limited%' OR LOWER(c.company) LIKE '%pvt%' THEN 4
    WHEN LOWER(c.company) LIKE '% limited%' THEN 3
    WHEN LOWER(c.company) LIKE '%llp%' THEN 2
    WHEN LOWER(c.company) LIKE '%enterprise%' THEN 1
    ELSE 0
  END
  +
  CASE 
    WHEN c.email IS NOT NULL AND c.email != ''
      AND LOWER(c.email) NOT LIKE '%gmail%' 
      AND LOWER(c.email) NOT LIKE '%yahoo%'
      AND LOWER(c.email) NOT LIKE '%hotmail%' THEN 2
    ELSE 0
  END
  +
  CASE 
    WHEN LOWER(c.notes) LIKE '%ahmedabad%' OR LOWER(c.notes) LIKE '%surat%' THEN 2
    WHEN LOWER(c.notes) LIKE '%vadodara%' OR LOWER(c.notes) LIKE '%rajkot%' 
      OR LOWER(c.notes) LIKE '%gandhinagar%' THEN 1
    ELSE 0
  END
  +
  CASE 
    WHEN LOWER(c.notes) LIKE '%floor%' OR LOWER(c.notes) LIKE '%plot%' 
      OR LOWER(c.notes) LIKE '%gidc%' OR LOWER(c.notes) LIKE '%office%' THEN 1
    ELSE 0
  END
) < 7;

-- Delete those same leads from clients
DELETE FROM clients
WHERE stage = 'lead'
AND (
  CASE 
    WHEN LOWER(company) LIKE '%private limited%' OR LOWER(company) LIKE '%pvt%' THEN 4
    WHEN LOWER(company) LIKE '% limited%' THEN 3
    WHEN LOWER(company) LIKE '%llp%' THEN 2
    WHEN LOWER(company) LIKE '%enterprise%' THEN 1
    ELSE 0
  END
  +
  CASE 
    WHEN email IS NOT NULL AND email != ''
      AND LOWER(email) NOT LIKE '%gmail%' 
      AND LOWER(email) NOT LIKE '%yahoo%'
      AND LOWER(email) NOT LIKE '%hotmail%' THEN 2
    ELSE 0
  END
  +
  CASE 
    WHEN LOWER(notes) LIKE '%ahmedabad%' OR LOWER(notes) LIKE '%surat%' THEN 2
    WHEN LOWER(notes) LIKE '%vadodara%' OR LOWER(notes) LIKE '%rajkot%' 
      OR LOWER(notes) LIKE '%gandhinagar%' THEN 1
    ELSE 0
  END
  +
  CASE 
    WHEN LOWER(notes) LIKE '%floor%' OR LOWER(notes) LIKE '%plot%' 
      OR LOWER(notes) LIKE '%gidc%' OR LOWER(notes) LIKE '%office%' THEN 1
    ELSE 0
  END
) < 7;

COMMIT;
