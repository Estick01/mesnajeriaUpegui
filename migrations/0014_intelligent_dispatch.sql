-- Repair: this table was created with drizzle-kit push in development and no earlier migration creates it.
-- IF NOT EXISTS keeps databases that already have it untouched.
CREATE TABLE IF NOT EXISTS `employee_dispatch_availability` (
	`id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`availability_status` enum('available','paused','offline') NOT NULL DEFAULT 'available',
	`accepting_auto_assignments` boolean NOT NULL DEFAULT true,
	`max_concurrent_services` int,
	`current_city_code` varchar(20),
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employee_dispatch_availability_id` PRIMARY KEY(`id`),
	CONSTRAINT `employee_dispatch_availability_employee_unique_idx` UNIQUE(`employee_id`),
	CONSTRAINT `emp_dispatch_emp_fk` FOREIGN KEY (`employee_id`) REFERENCES `employee_profiles`(`id`)
);
--> statement-breakpointCREATE TABLE `employee_locations` (
  `id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `latitude` decimal(10,7) NOT NULL,
  `longitude` decimal(10,7) NOT NULL,
  `accuracy_meters` decimal(8,2),
  `source` enum('gps','manual','network') NOT NULL DEFAULT 'gps',
  `recorded_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `employee_locations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assignment_holds` (
  `id` varchar(36) NOT NULL,
  `service_id` varchar(36),
  `employee_id` varchar(36) NOT NULL,
  `created_by_user_id` varchar(36) NOT NULL,
  `status` enum('active','expired','confirmed','cancelled') NOT NULL DEFAULT 'active',
  `score` decimal(12,3) NOT NULL,
  `estimated_pickup_at` timestamp NOT NULL,
  `estimated_delivery_at` timestamp NOT NULL,
  `expires_at` timestamp NOT NULL,
  `base_dispatch_version` int NOT NULL DEFAULT 0,
  `request_snapshot` json NOT NULL,
  `route_plan_snapshot` json NOT NULL,
  `score_breakdown` json NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `assignment_holds_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employee_route_stops` (
  `id` varchar(36) NOT NULL,
  `employee_id` varchar(36) NOT NULL,
  `service_id` varchar(36) NOT NULL,
  `assignment_id` varchar(36),
  `type` enum('pickup','delivery') NOT NULL,
  `status` enum('pending','in_progress','arrived','completed','skipped','failed') NOT NULL DEFAULT 'pending',
  `sequence` int NOT NULL,
  `route_version` int NOT NULL DEFAULT 0,
  `latitude` decimal(10,7) NOT NULL,
  `longitude` decimal(10,7) NOT NULL,
  `address` text NOT NULL,
  `estimated_arrival_at` timestamp,
  `completed_at` timestamp,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `employee_route_stops_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `dispatch_logs` (
  `id` varchar(36) NOT NULL,
  `service_id` varchar(36),
  `hold_id` varchar(36),
  `employee_id` varchar(36),
  `outcome` enum('candidate','rejected','recommended','held','confirmed','failed') NOT NULL,
  `score` decimal(12,3),
  `reason` json NOT NULL,
  `candidate_route` json,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `dispatch_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_type_vehicle_rules` (
  `id` int AUTO_INCREMENT NOT NULL,
  `service_type_id` int NOT NULL,
  `vehicle_type` enum('motorcycle','car','van','truck','bicycle','other') NOT NULL,
  `active` boolean NOT NULL DEFAULT true,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `service_type_vehicle_rules_id` PRIMARY KEY(`id`),
  CONSTRAINT `service_type_vehicle_rule_unique_idx` UNIQUE(`service_type_id`,`vehicle_type`)
);
--> statement-breakpoint
ALTER TABLE `employee_dispatch_availability` MODIFY COLUMN `max_concurrent_services` int NULL DEFAULT NULL;
--> statement-breakpoint
ALTER TABLE `employee_dispatch_availability` ADD `dispatch_version` int NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE `service_types` ADD `minimum_vehicle_capacity_kg` decimal(10,2);
--> statement-breakpoint
ALTER TABLE `services` ADD `estimated_pickup_at` timestamp;
--> statement-breakpoint
ALTER TABLE `services` ADD `estimated_delivery_at` timestamp;
--> statement-breakpoint
ALTER TABLE `services` ADD `dispatch_estimate_source` varchar(30);
--> statement-breakpoint
ALTER TABLE `services` ADD `dispatch_last_calculated_at` timestamp;
--> statement-breakpoint
CREATE INDEX `employee_locations_employee_recorded_idx` ON `employee_locations` (`employee_id`,`recorded_at`);
--> statement-breakpoint
CREATE INDEX `assignment_holds_employee_status_expiry_idx` ON `assignment_holds` (`employee_id`,`status`,`expires_at`);
--> statement-breakpoint
CREATE INDEX `assignment_holds_creator_status_idx` ON `assignment_holds` (`created_by_user_id`,`status`);
--> statement-breakpoint
CREATE INDEX `route_stops_employee_status_sequence_idx` ON `employee_route_stops` (`employee_id`,`status`,`sequence`);
--> statement-breakpoint
CREATE INDEX `route_stops_service_type_idx` ON `employee_route_stops` (`service_id`,`type`);
--> statement-breakpoint
CREATE INDEX `dispatch_logs_service_created_idx` ON `dispatch_logs` (`service_id`,`created_at`);
--> statement-breakpoint
CREATE INDEX `dispatch_logs_employee_created_idx` ON `dispatch_logs` (`employee_id`,`created_at`);
--> statement-breakpoint
CREATE INDEX `service_type_vehicle_rule_type_active_idx` ON `service_type_vehicle_rules` (`service_type_id`,`active`);
--> statement-breakpoint
ALTER TABLE `employee_locations` ADD CONSTRAINT `employee_locations_employee_id_employee_profiles_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employee_profiles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `assignment_holds` ADD CONSTRAINT `assignment_holds_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `assignment_holds` ADD CONSTRAINT `assignment_holds_employee_id_employee_profiles_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employee_profiles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `assignment_holds` ADD CONSTRAINT `assignment_holds_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `employee_route_stops` ADD CONSTRAINT `employee_route_stops_employee_id_employee_profiles_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employee_profiles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `employee_route_stops` ADD CONSTRAINT `employee_route_stops_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `employee_route_stops` ADD CONSTRAINT `employee_route_stops_assignment_id_service_assignments_id_fk` FOREIGN KEY (`assignment_id`) REFERENCES `service_assignments`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `dispatch_logs` ADD CONSTRAINT `dispatch_logs_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `dispatch_logs` ADD CONSTRAINT `dispatch_logs_employee_id_employee_profiles_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employee_profiles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `service_type_vehicle_rules` ADD CONSTRAINT `service_type_vehicle_rules_service_type_id_service_types_id_fk` FOREIGN KEY (`service_type_id`) REFERENCES `service_types`(`id`) ON DELETE no action ON UPDATE no action;
