-- Add more realistic customer data
INSERT INTO customers (id, email, first_name, last_name, customer_segment, lifetime_value, created_at) VALUES
(4, 'sarah.johnson@techcorp.com', 'Sarah', 'Johnson', 'Premium', 8500.00, '2025-06-15 10:00:00'),
(5, 'michael.brown@startup.io', 'Michael', 'Brown', 'VIP', 15000.00, '2025-06-20 14:30:00'),
(6, 'emily.davis@company.com', 'Emily', 'Davis', 'Standard', 2500.00, '2025-07-01 09:15:00'),
(7, 'david.wilson@enterprise.org', 'David', 'Wilson', 'VIP', 22000.00, '2025-06-25 16:45:00'),
(8, 'lisa.anderson@business.net', 'Lisa', 'Anderson', 'Premium', 6800.00, '2025-07-05 11:20:00'),
(9, 'james.taylor@corp.com', 'James', 'Taylor', 'Standard', 1800.00, '2025-07-10 13:00:00'),
(10, 'maria.garcia@company.co', 'Maria', 'Garcia', 'Premium', 9200.00, '2025-06-28 15:30:00'),
(11, 'robert.lee@startup.com', 'Robert', 'Lee', 'VIP', 18500.00, '2025-07-02 12:10:00'),
(12, 'jennifer.white@tech.io', 'Jennifer', 'White', 'Standard', 3200.00, '2025-07-08 10:45:00'),
(13, 'william.martin@biz.org', 'William', 'Martin', 'Premium', 7600.00, '2025-07-12 14:20:00');

-- Add realistic order data with varying amounts and dates
INSERT INTO orders (id, customer_id, total_amount, status, created_at) VALUES
-- Recent successful orders (last 2 weeks)
(1, 4, 1200.00, 'completed', '2025-07-24 10:30:00'),
(2, 5, 2500.00, 'completed', '2025-07-23 14:15:00'),
(3, 6, 450.00, 'completed', '2025-07-22 09:45:00'),
(4, 7, 3200.00, 'completed', '2025-07-21 16:20:00'),
(5, 8, 850.00, 'completed', '2025-07-20 11:10:00'),
(6, 9, 320.00, 'completed', '2025-07-19 13:30:00'),
(7, 10, 1800.00, 'completed', '2025-07-18 15:45:00'),
(8, 11, 4200.00, 'completed', '2025-07-17 12:20:00'),
(9, 12, 680.00, 'completed', '2025-07-16 10:00:00'),
(10, 13, 950.00, 'completed', '2025-07-15 14:30:00'),

-- More orders from the past month
(11, 4, 800.00, 'completed', '2025-07-14 09:15:00'),
(12, 5, 1500.00, 'completed', '2025-07-13 16:40:00'),
(13, 6, 380.00, 'completed', '2025-07-12 11:25:00'),
(14, 7, 2800.00, 'completed', '2025-07-11 14:10:00'),
(15, 8, 720.00, 'completed', '2025-07-10 12:50:00'),
(16, 9, 290.00, 'completed', '2025-07-09 10:35:00'),
(17, 10, 1600.00, 'completed', '2025-07-08 15:20:00'),
(18, 11, 3800.00, 'completed', '2025-07-07 13:45:00'),
(19, 12, 520.00, 'completed', '2025-07-06 11:30:00'),
(20, 13, 1100.00, 'completed', '2025-07-05 16:15:00'),

-- Earlier this month
(21, 4, 650.00, 'completed', '2025-07-04 09:40:00'),
(22, 5, 2200.00, 'completed', '2025-07-03 14:25:00'),
(23, 6, 420.00, 'completed', '2025-07-02 10:50:00'),
(24, 7, 3500.00, 'completed', '2025-07-01 15:35:00'),
(25, 8, 780.00, 'completed', '2025-06-30 12:20:00'),
(26, 9, 340.00, 'completed', '2025-06-29 11:15:00'),
(27, 10, 1900.00, 'completed', '2025-06-28 16:45:00'),
(28, 11, 4100.00, 'completed', '2025-06-27 13:30:00'),
(29, 12, 590.00, 'completed', '2025-06-26 10:25:00'),
(30, 13, 1250.00, 'completed', '2025-06-25 15:10:00'),

-- Some pending/processing orders
(31, 4, 900.00, 'pending', '2025-07-25 10:00:00'),
(32, 5, 1800.00, 'processing', '2025-07-25 11:30:00'),
(33, 6, 450.00, 'pending', '2025-07-25 14:20:00'),

-- Some failed orders (for realistic data)
(34, 9, 380.00, 'failed', '2025-07-24 16:30:00'),
(35, 12, 220.00, 'failed', '2025-07-23 12:15:00');
