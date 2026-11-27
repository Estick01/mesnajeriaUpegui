CREATE TABLE `municipalities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(30) NOT NULL,
	`name` varchar(150) NOT NULL,
	`department_code` varchar(20),
	`department_name` varchar(150),
	`country_code` varchar(3) NOT NULL DEFAULT 'COL',
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `municipalities_id` PRIMARY KEY(`id`),
	CONSTRAINT `municipalities_code_unique_idx` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `cities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`municipality_id` int NOT NULL,
	`code` varchar(30) NOT NULL,
	`name` varchar(150) NOT NULL,
	`country_code` varchar(3) NOT NULL DEFAULT 'COL',
	`is_primary` boolean NOT NULL DEFAULT true,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cities_id` PRIMARY KEY(`id`),
	CONSTRAINT `cities_code_unique_idx` UNIQUE(`code`)
);
--> statement-breakpoint
INSERT INTO `municipalities` (`code`, `name`, `department_code`, `department_name`, `country_code`, `is_active`) VALUES
	('MED', 'Medellin', 'ANT', 'Antioquia', 'COL', true),
	('ENV', 'Envigado', 'ANT', 'Antioquia', 'COL', true),
	('SAB', 'Sabaneta', 'ANT', 'Antioquia', 'COL', true),
	('BOG', 'Bogota D.C.', 'DC', 'Bogota D.C.', 'COL', true),
	('BEL', 'Bello', 'ANT', 'Antioquia', 'COL', true)
ON DUPLICATE KEY UPDATE
	`name` = VALUES(`name`),
	`department_code` = VALUES(`department_code`),
	`department_name` = VALUES(`department_name`),
	`is_active` = VALUES(`is_active`);
--> statement-breakpoint
INSERT INTO `cities` (`municipality_id`, `code`, `name`, `country_code`, `is_primary`, `is_active`)
SELECT m.`id`, m.`code`, m.`name`, m.`country_code`, true, m.`is_active`
FROM `municipalities` m
WHERE m.`code` IN ('MED', 'ENV', 'SAB', 'BOG', 'BEL')
ON DUPLICATE KEY UPDATE
	`name` = VALUES(`name`),
	`municipality_id` = VALUES(`municipality_id`),
	`is_active` = VALUES(`is_active`);
--> statement-breakpoint
ALTER TABLE `cities` ADD CONSTRAINT `cities_municipality_id_municipalities_id_fk` FOREIGN KEY (`municipality_id`) REFERENCES `municipalities`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `municipalities_department_idx` ON `municipalities` (`department_code`);
--> statement-breakpoint
CREATE INDEX `cities_municipality_idx` ON `cities` (`municipality_id`);
