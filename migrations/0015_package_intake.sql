CREATE TABLE `geocode_cache` (
	`address_key` varchar(255) NOT NULL,
	`latitude` decimal(10,7) NOT NULL,
	`longitude` decimal(10,7) NOT NULL,
	`formatted_address` text NOT NULL,
	`quality` enum('exact','interpolated','low','outside_area','failed','manual') NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `geocode_cache_address_key` PRIMARY KEY(`address_key`)
);
--> statement-breakpoint
CREATE TABLE `package_batches` (
	`id` varchar(36) NOT NULL,
	`batch_date` date NOT NULL,
	`source` enum('file','manual','xcargo_api') NOT NULL DEFAULT 'file',
	`status` enum('open','planning','dispatched','closed') NOT NULL DEFAULT 'open',
	`original_file_name` varchar(255),
	`created_by_user_id` varchar(36) NOT NULL,
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `package_batches_id` PRIMARY KEY(`id`),
	CONSTRAINT `package_batches_date_unique_idx` UNIQUE(`batch_date`)
);
--> statement-breakpoint
CREATE TABLE `package_events` (
	`id` varchar(36) NOT NULL,
	`package_id` varchar(36) NOT NULL,
	`actor_user_id` varchar(36),
	`from_status` enum('received','needs_review','ready','assigned','out_for_delivery','delivered','failed','returned_to_warehouse','rescheduled','returned_to_xcargo'),
	`to_status` enum('received','needs_review','ready','assigned','out_for_delivery','delivered','failed','returned_to_warehouse','rescheduled','returned_to_xcargo') NOT NULL,
	`reason` varchar(255),
	`latitude` decimal(10,7),
	`longitude` decimal(10,7),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `package_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `package_import_profiles` (
	`id` varchar(36) NOT NULL,
	`name` varchar(80) NOT NULL,
	`mapping` json NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `package_import_profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `package_import_profiles_name_unique_idx` UNIQUE(`name`)
);
--> statement-breakpoint
CREATE TABLE `packages` (
	`id` varchar(36) NOT NULL,
	`batch_id` varchar(36) NOT NULL,
	`verification_code` varchar(80) NOT NULL,
	`xcargo_guide` varchar(80),
	`recipient_name` varchar(150) NOT NULL,
	`phone` varchar(20) NOT NULL,
	`address_raw` text NOT NULL,
	`address_normalized` text NOT NULL,
	`address_complement` varchar(150),
	`address_key` varchar(255) NOT NULL,
	`neighborhood` varchar(120),
	`municipality` varchar(120),
	`weight_kg` decimal(8,2),
	`notes` text,
	`latitude` decimal(10,7),
	`longitude` decimal(10,7),
	`geocode_quality` enum('exact','interpolated','low','outside_area','failed','manual'),
	`geocode_error` varchar(255),
	`status` enum('received','needs_review','ready','assigned','out_for_delivery','delivered','failed','returned_to_warehouse','rescheduled','returned_to_xcargo') NOT NULL DEFAULT 'received',
	`attempt_count` int NOT NULL DEFAULT 1,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `packages_id` PRIMARY KEY(`id`),
	CONSTRAINT `packages_verification_code_unique_idx` UNIQUE(`verification_code`)
);
--> statement-breakpoint
ALTER TABLE `package_batches` ADD CONSTRAINT `package_batches_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `package_events` ADD CONSTRAINT `package_events_package_id_packages_id_fk` FOREIGN KEY (`package_id`) REFERENCES `packages`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `package_events` ADD CONSTRAINT `package_events_actor_user_id_users_id_fk` FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `packages` ADD CONSTRAINT `packages_batch_id_package_batches_id_fk` FOREIGN KEY (`batch_id`) REFERENCES `package_batches`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `package_events_package_created_idx` ON `package_events` (`package_id`,`created_at`);
--> statement-breakpoint
CREATE INDEX `packages_batch_status_idx` ON `packages` (`batch_id`,`status`);
--> statement-breakpoint
CREATE INDEX `packages_address_key_idx` ON `packages` (`address_key`);
