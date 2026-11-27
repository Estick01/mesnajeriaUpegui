CREATE TABLE `vehicle_assignments` (
	`id` varchar(36) NOT NULL,
	`vehicle_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`assigned_by_user_id` varchar(36),
	`released_by_user_id` varchar(36),
	`status` enum('active','released') NOT NULL DEFAULT 'active',
	`assigned_at` timestamp NOT NULL DEFAULT (now()),
	`released_at` timestamp,
	`notes` text,
	`release_notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vehicle_assignments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
INSERT INTO `vehicle_assignments` (
	`id`,
	`vehicle_id`,
	`employee_id`,
	`assigned_by_user_id`,
	`status`,
	`assigned_at`,
	`notes`,
	`created_at`,
	`updated_at`
)
SELECT UUID(), v.`id`, v.`assigned_employee_id`, NULL, 'active', v.`updated_at`, 'Asignacion migrada desde vehicles.assigned_employee_id', v.`created_at`, v.`updated_at`
FROM `vehicles` v
WHERE v.`assigned_employee_id` IS NOT NULL;
--> statement-breakpoint
ALTER TABLE `vehicle_assignments` ADD CONSTRAINT `vehicle_assignments_vehicle_id_vehicles_id_fk` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `vehicle_assignments` ADD CONSTRAINT `vehicle_assignments_employee_id_employee_profiles_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employee_profiles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `vehicle_assignments` ADD CONSTRAINT `vehicle_assignments_assigned_by_user_id_users_id_fk` FOREIGN KEY (`assigned_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `vehicle_assignments` ADD CONSTRAINT `vehicle_assignments_released_by_user_id_users_id_fk` FOREIGN KEY (`released_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `vehicle_assignments_vehicle_status_idx` ON `vehicle_assignments` (`vehicle_id`,`status`);
--> statement-breakpoint
CREATE INDEX `vehicle_assignments_employee_status_idx` ON `vehicle_assignments` (`employee_id`,`status`);
