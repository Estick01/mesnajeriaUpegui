ALTER TABLE `packages` ADD `warehouse_received_at` timestamp NULL;
--> statement-breakpoint
ALTER TABLE `package_batches` ADD `closed_at` timestamp NULL;
--> statement-breakpoint
ALTER TABLE `package_batches` ADD `closed_by_user_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `package_batches` ADD `closing_notes` text;
--> statement-breakpoint
ALTER TABLE `package_batches` ADD CONSTRAINT `package_batches_closed_by_user_id_users_id_fk` FOREIGN KEY (`closed_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
