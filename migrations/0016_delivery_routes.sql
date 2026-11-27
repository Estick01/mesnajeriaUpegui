ALTER TABLE `packages` ADD `route_stop_id` varchar(36);
--> statement-breakpoint
CREATE TABLE `delivery_route_stops` (
	`id` varchar(36) NOT NULL,
	`route_id` varchar(36) NOT NULL,
	`sequence` int NOT NULL,
	`location_key` varchar(255) NOT NULL,
	`latitude` decimal(10,7) NOT NULL,
	`longitude` decimal(10,7) NOT NULL,
	`address_normalized` text NOT NULL,
	`package_count` int NOT NULL,
	`estimated_arrival_at` timestamp NOT NULL,
	`status` enum('pending','arrived','completed','failed','skipped') NOT NULL DEFAULT 'pending',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `delivery_route_stops_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `delivery_routes` (
	`id` varchar(36) NOT NULL,
	`batch_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`vehicle_id` varchar(36),
	`trip_number` int NOT NULL,
	`status` enum('draft','published','in_progress','completed') NOT NULL DEFAULT 'draft',
	`planned_start_at` timestamp NOT NULL,
	`estimated_end_at` timestamp NOT NULL,
	`distance_meters` int NOT NULL DEFAULT 0,
	`duration_seconds` int NOT NULL DEFAULT 0,
	`approximate` boolean NOT NULL DEFAULT false,
	`over_capacity` boolean NOT NULL DEFAULT false,
	`created_by_user_id` varchar(36) NOT NULL,
	`published_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `delivery_routes_id` PRIMARY KEY(`id`),
	CONSTRAINT `delivery_routes_batch_employee_trip_unique_idx` UNIQUE(`batch_id`,`employee_id`,`trip_number`)
);
--> statement-breakpoint
CREATE TABLE `routing_usage` (
	`usage_date` date NOT NULL,
	`matrix_elements` int NOT NULL DEFAULT 0,
	CONSTRAINT `routing_usage_usage_date` PRIMARY KEY(`usage_date`)
);
--> statement-breakpoint
CREATE TABLE `warehouses` (
	`id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`address` text NOT NULL,
	`latitude` decimal(10,7) NOT NULL,
	`longitude` decimal(10,7) NOT NULL,
	`is_default` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `warehouses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `delivery_route_stops` ADD CONSTRAINT `delivery_route_stops_route_id_delivery_routes_id_fk` FOREIGN KEY (`route_id`) REFERENCES `delivery_routes`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `delivery_routes` ADD CONSTRAINT `delivery_routes_batch_id_package_batches_id_fk` FOREIGN KEY (`batch_id`) REFERENCES `package_batches`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `delivery_routes` ADD CONSTRAINT `delivery_routes_employee_id_employee_profiles_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employee_profiles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `delivery_routes` ADD CONSTRAINT `delivery_routes_vehicle_id_vehicles_id_fk` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `delivery_routes` ADD CONSTRAINT `delivery_routes_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `packages` ADD CONSTRAINT `packages_route_stop_id_delivery_route_stops_id_fk` FOREIGN KEY (`route_stop_id`) REFERENCES `delivery_route_stops`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `delivery_route_stops_route_sequence_idx` ON `delivery_route_stops` (`route_id`,`sequence`);
--> statement-breakpoint
CREATE INDEX `delivery_routes_employee_status_idx` ON `delivery_routes` (`employee_id`,`status`);
--> statement-breakpoint
CREATE INDEX `packages_route_stop_idx` ON `packages` (`route_stop_id`);
