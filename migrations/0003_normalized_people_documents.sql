CREATE TABLE `document_types` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(30) NOT NULL,
	`name` varchar(120) NOT NULL,
	`country_code` varchar(3) NOT NULL DEFAULT 'COL',
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `document_types_id` PRIMARY KEY(`id`),
	CONSTRAINT `document_types_code_unique_idx` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `people` (
	`id` varchar(36) NOT NULL,
	`document_type_id` int NOT NULL,
	`document_number` varchar(40) NOT NULL,
	`full_name` varchar(180) NOT NULL,
	`email` varchar(255),
	`phone` varchar(30),
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `people_id` PRIMARY KEY(`id`),
	CONSTRAINT `people_document_unique_idx` UNIQUE(`document_type_id`,`document_number`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `person_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `employee_profiles` ADD `person_id` varchar(36);
--> statement-breakpoint
INSERT INTO `document_types` (`code`, `name`, `country_code`, `is_active`) VALUES
	('CC', 'Cedula de ciudadania', 'COL', true),
	('CE', 'Cedula de extranjeria', 'COL', true),
	('NIT', 'NIT', 'COL', true),
	('PASAPORTE', 'Pasaporte', 'COL', true),
	('TI', 'Tarjeta de identidad', 'COL', true);
--> statement-breakpoint
INSERT INTO `people` (`id`, `document_type_id`, `document_number`, `full_name`, `email`, `phone`, `notes`, `created_at`, `updated_at`)
SELECT
	UUID(),
	dt.`id`,
	ep.`document_number`,
	COALESCE(u.`name`, u.`email`, ep.`employee_code`),
	u.`email`,
	ep.`phone`,
	ep.`notes`,
	ep.`created_at`,
	ep.`updated_at`
FROM `employee_profiles` ep
INNER JOIN `users` u ON u.`id` = ep.`user_id`
INNER JOIN `document_types` dt ON dt.`code` = ep.`document_type`
ON DUPLICATE KEY UPDATE
	`full_name` = VALUES(`full_name`),
	`email` = VALUES(`email`),
	`phone` = VALUES(`phone`);
--> statement-breakpoint
UPDATE `employee_profiles` ep
INNER JOIN `document_types` dt ON dt.`code` = ep.`document_type`
INNER JOIN `people` p ON p.`document_type_id` = dt.`id` AND p.`document_number` = ep.`document_number`
SET ep.`person_id` = p.`id`;
--> statement-breakpoint
UPDATE `users` u
INNER JOIN `employee_profiles` ep ON ep.`user_id` = u.`id`
SET u.`person_id` = ep.`person_id`
WHERE ep.`person_id` IS NOT NULL;
--> statement-breakpoint
ALTER TABLE `people` ADD CONSTRAINT `people_document_type_id_document_types_id_fk` FOREIGN KEY (`document_type_id`) REFERENCES `document_types`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_person_id_people_id_fk` FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `employee_profiles` ADD CONSTRAINT `employee_profiles_person_id_people_id_fk` FOREIGN KEY (`person_id`) REFERENCES `people`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `people_full_name_idx` ON `people` (`full_name`);
--> statement-breakpoint
CREATE INDEX `users_person_idx` ON `users` (`person_id`);
--> statement-breakpoint
CREATE INDEX `employee_profiles_person_idx` ON `employee_profiles` (`person_id`);
