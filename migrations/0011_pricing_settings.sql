CREATE TABLE `pricing_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(40) NOT NULL,
	`base_price` decimal(12,2) NOT NULL DEFAULT '10000',
	`price_per_km` decimal(12,2) NOT NULL DEFAULT '2500',
	`danger_zone_extra` decimal(12,2) NOT NULL DEFAULT '12000',
	`updated_by_user_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `pricing_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `pricing_settings_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `pricing_settings` ADD CONSTRAINT `pricing_settings_updated_by_user_id_users_id_fk` FOREIGN KEY (`updated_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
INSERT INTO `pricing_settings` (`code`, `base_price`, `price_per_km`, `danger_zone_extra`)
VALUES ('default', '10000', '2500', '12000')
ON DUPLICATE KEY UPDATE `code` = `code`;
