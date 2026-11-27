ALTER TABLE `municipalities` ADD `is_service_area` boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE TABLE `neighborhoods` (
	`id` int AUTO_INCREMENT NOT NULL,
	`municipality_id` int NOT NULL,
	`code` varchar(30) NOT NULL,
	`name` varchar(150) NOT NULL,
	`kind` enum('barrio','vereda') NOT NULL DEFAULT 'barrio',
	`comuna` varchar(120),
	`min_lat` decimal(10,7) NOT NULL,
	`max_lat` decimal(10,7) NOT NULL,
	`min_lng` decimal(10,7) NOT NULL,
	`max_lng` decimal(10,7) NOT NULL,
	`polygons` json NOT NULL,
	`source` varchar(255) NOT NULL,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `neighborhoods_id` PRIMARY KEY(`id`),
	CONSTRAINT `neighborhoods_municipality_code_unique_idx` UNIQUE(`municipality_id`,`code`)
);
--> statement-breakpoint
ALTER TABLE `neighborhoods` ADD CONSTRAINT `neighborhoods_municipality_id_municipalities_id_fk` FOREIGN KEY (`municipality_id`) REFERENCES `municipalities`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `neighborhoods_municipality_name_idx` ON `neighborhoods` (`municipality_id`,`name`);
--> statement-breakpoint
CREATE INDEX `neighborhoods_bbox_idx` ON `neighborhoods` (`min_lat`,`max_lat`,`min_lng`,`max_lng`);