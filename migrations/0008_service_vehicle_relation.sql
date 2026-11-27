ALTER TABLE `services` ADD `vehicle_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `services` ADD CONSTRAINT `services_vehicle_id_vehicles_id_fk` FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `services_vehicle_idx` ON `services` (`vehicle_id`);
