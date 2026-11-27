CREATE TABLE `delivery_stop_evidences` (
	`id` varchar(36) NOT NULL,
	`stop_id` varchar(36) NOT NULL,
	`route_id` varchar(36) NOT NULL,
	`created_by_user_id` varchar(36) NOT NULL,
	`storage_key` varchar(500) NOT NULL,
	`original_file_name` varchar(255) NOT NULL,
	`mime_type` varchar(120) NOT NULL,
	`file_size_bytes` int NOT NULL,
	`latitude` decimal(10,7),
	`longitude` decimal(10,7),
	`captured_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `delivery_stop_evidences_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `delivery_stop_evidences` ADD CONSTRAINT `delivery_stop_evidences_stop_id_delivery_route_stops_id_fk` FOREIGN KEY (`stop_id`) REFERENCES `delivery_route_stops`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `delivery_stop_evidences` ADD CONSTRAINT `delivery_stop_evidences_route_id_delivery_routes_id_fk` FOREIGN KEY (`route_id`) REFERENCES `delivery_routes`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `delivery_stop_evidences` ADD CONSTRAINT `delivery_stop_evidences_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `delivery_stop_evidences_stop_idx` ON `delivery_stop_evidences` (`stop_id`);
--> statement-breakpoint
CREATE INDEX `delivery_stop_evidences_route_idx` ON `delivery_stop_evidences` (`route_id`);