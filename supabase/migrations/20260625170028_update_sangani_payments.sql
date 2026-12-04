
-- Correct the advance amount to 10999 (actual received) and mark it paid
update public.payments
set amount = 10999,
    label = 'Advance (received)',
    paid = true,
    paid_at = '2026-06-25'
where id = 'c89a7e6d-7960-4dfd-a953-3aeec9d9eaf3';

-- Correct the final payment to 11000 (pending balance) 
update public.payments
set amount = 11000,
    label = 'Final payment (pending)'
where id = 'de7bbd24-fe37-4e9a-8008-12840fd49d03';
