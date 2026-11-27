ALTER TABLE `packages` ADD `intake_scanned_at` timestamp NULL;
--> statement-breakpoint
ALTER TABLE `packages` ADD `intake_scanned_by_user_id` varchar(36);
