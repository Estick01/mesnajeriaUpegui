CREATE TABLE `client_saved_addresses` (
  `id` varchar(36) NOT NULL,
  `user_id` varchar(36) NOT NULL,
  `client_company_id` varchar(36) NOT NULL,
  `label` varchar(80) NOT NULL,
  `address` text NOT NULL,
  `city` varchar(120),
  `department` varchar(120),
  `latitude` decimal(10,7),
  `longitude` decimal(10,7),
  `notes` text,
  `is_default` boolean NOT NULL DEFAULT false,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `client_saved_addresses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `client_notification_preferences` (
  `id` varchar(36) NOT NULL,
  `user_id` varchar(36) NOT NULL,
  `service_status_updates` boolean NOT NULL DEFAULT true,
  `whatsapp_notifications` boolean NOT NULL DEFAULT true,
  `email_notifications` boolean NOT NULL DEFAULT true,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `client_notification_preferences_id` PRIMARY KEY(`id`),
  CONSTRAINT `client_notification_preferences_user_idx` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `client_user_preferences` (
  `id` varchar(36) NOT NULL,
  `user_id` varchar(36) NOT NULL,
  `language` varchar(10) NOT NULL DEFAULT 'es',
  `dark_mode` boolean NOT NULL DEFAULT false,
  `default_service_type_id` int,
  `default_time_window_start` varchar(5),
  `default_time_window_end` varchar(5),
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `client_user_preferences_id` PRIMARY KEY(`id`),
  CONSTRAINT `client_user_preferences_user_idx` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `client_payment_methods` (
  `id` varchar(36) NOT NULL,
  `user_id` varchar(36) NOT NULL,
  `client_company_id` varchar(36) NOT NULL,
  `method_type` enum('cash','bank_transfer','monthly_contract','other') NOT NULL DEFAULT 'bank_transfer',
  `label` varchar(120) NOT NULL,
  `details` varchar(255),
  `is_default` boolean NOT NULL DEFAULT false,
  `is_active` boolean NOT NULL DEFAULT true,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `client_payment_methods_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `client_saved_addresses_user_idx` ON `client_saved_addresses` (`user_id`);
--> statement-breakpoint
CREATE INDEX `client_saved_addresses_company_idx` ON `client_saved_addresses` (`client_company_id`);
--> statement-breakpoint
CREATE INDEX `client_payment_methods_user_idx` ON `client_payment_methods` (`user_id`);
--> statement-breakpoint
CREATE INDEX `client_payment_methods_company_idx` ON `client_payment_methods` (`client_company_id`);
--> statement-breakpoint
ALTER TABLE `client_saved_addresses` ADD CONSTRAINT `client_saved_addresses_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `client_saved_addresses` ADD CONSTRAINT `client_saved_addresses_client_company_id_client_companies_id_fk` FOREIGN KEY (`client_company_id`) REFERENCES `client_companies`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `client_notification_preferences` ADD CONSTRAINT `client_notification_preferences_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `client_user_preferences` ADD CONSTRAINT `client_user_preferences_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `client_user_preferences` ADD CONSTRAINT `client_user_preferences_service_type_fk` FOREIGN KEY (`default_service_type_id`) REFERENCES `service_types`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `client_payment_methods` ADD CONSTRAINT `client_payment_methods_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `client_payment_methods` ADD CONSTRAINT `client_payment_methods_client_company_id_client_companies_id_fk` FOREIGN KEY (`client_company_id`) REFERENCES `client_companies`(`id`) ON DELETE no action ON UPDATE no action;
