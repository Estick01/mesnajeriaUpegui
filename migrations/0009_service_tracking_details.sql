ALTER TABLE `services` ADD `total_weight_kg` decimal(10,2);
--> statement-breakpoint
ALTER TABLE `services` ADD `package_count` int;
--> statement-breakpoint
ALTER TABLE `services` ADD `estimated_value` decimal(12,2);
--> statement-breakpoint
ALTER TABLE `services` ADD `payment_method` varchar(80);
