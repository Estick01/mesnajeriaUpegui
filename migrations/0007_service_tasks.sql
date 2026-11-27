CREATE TABLE `service_tasks` (
	`id` varchar(36) NOT NULL,
	`service_id` varchar(36) NOT NULL,
	`task_number` int NOT NULL DEFAULT 1,
	`type` enum('procedure','delivery','pickup','documentation','other') NOT NULL DEFAULT 'procedure',
	`title` varchar(180) NOT NULL,
	`description` text,
	`destination_entity_id` varchar(36),
	`pickup_address` text,
	`destination_address` text,
	`priority_code` enum('low','medium','high','urgent') NOT NULL DEFAULT 'medium',
	`status` enum('pending','assigned','in_progress','completed','incident','cancelled') NOT NULL DEFAULT 'pending',
	`assigned_employee_id` varchar(36),
	`due_at` timestamp,
	`completed_at` timestamp,
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `service_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `service_evidences` ADD `service_task_id` varchar(36);
--> statement-breakpoint
INSERT INTO `service_tasks` (
	`id`,
	`service_id`,
	`task_number`,
	`type`,
	`title`,
	`description`,
	`destination_entity_id`,
	`pickup_address`,
	`destination_address`,
	`priority_code`,
	`status`,
	`assigned_employee_id`,
	`due_at`,
	`completed_at`,
	`notes`,
	`created_at`,
	`updated_at`
)
SELECT
	UUID(),
	s.`id`,
	1,
	'procedure',
	s.`title`,
	s.`description`,
	s.`destination_entity_id`,
	s.`pickup_address`,
	s.`destination_address`,
	s.`priority_code`,
	CASE
		WHEN s.`status_code` IN ('completed','received','filed') THEN 'completed'
		WHEN s.`status_code` = 'incident' THEN 'incident'
		WHEN s.`status_code` = 'cancelled' THEN 'cancelled'
		WHEN s.`status_code` IN ('assigned','picked_up','in_transit','at_destination') THEN 'in_progress'
		ELSE 'pending'
	END,
	sa.`employee_id`,
	s.`due_at`,
	s.`completed_at`,
	'Tarea principal migrada desde la solicitud',
	s.`created_at`,
	s.`updated_at`
FROM `services` s
LEFT JOIN `service_assignments` sa ON sa.`id` = s.`current_assignment_id`;
--> statement-breakpoint
ALTER TABLE `service_tasks` ADD CONSTRAINT `service_tasks_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `service_tasks` ADD CONSTRAINT `service_tasks_destination_entity_id_destination_entities_id_fk` FOREIGN KEY (`destination_entity_id`) REFERENCES `destination_entities`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `service_tasks` ADD CONSTRAINT `service_tasks_assigned_employee_id_employee_profiles_id_fk` FOREIGN KEY (`assigned_employee_id`) REFERENCES `employee_profiles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `service_evidences` ADD CONSTRAINT `service_evidences_service_task_id_service_tasks_id_fk` FOREIGN KEY (`service_task_id`) REFERENCES `service_tasks`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `service_tasks_service_status_idx` ON `service_tasks` (`service_id`,`status`);
--> statement-breakpoint
CREATE INDEX `service_tasks_employee_status_idx` ON `service_tasks` (`assigned_employee_id`,`status`);
--> statement-breakpoint
CREATE INDEX `service_tasks_type_status_idx` ON `service_tasks` (`type`,`status`);
--> statement-breakpoint
CREATE INDEX `service_evidences_task_idx` ON `service_evidences` (`service_task_id`);
