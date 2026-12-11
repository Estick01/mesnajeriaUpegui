ALTER TABLE `packages` ADD `intake_scanned_at` timestamp NULL;
--> statement-breakpoint
ALTER TABLE `packages` ADD `intake_scanned_by_user_id` varchar(36);
--> statement-breakpoint
-- Repair: objects created with drizzle-kit push in development that no migration created.
-- Only fresh databases run this (already-applied migrations are never re-run).
CREATE TABLE `client_onboarding_requests` (
	`id` varchar(36) NOT NULL,
	`client_company_id` varchar(36) NOT NULL,
	`admin_user_id` varchar(36) NOT NULL,
	`legal_name_snapshot` varchar(180) NOT NULL,
	`tax_id_snapshot` varchar(40) NOT NULL,
	`contact_name_snapshot` varchar(150),
	`contact_email_snapshot` varchar(255) NOT NULL,
	`contact_phone_snapshot` varchar(30),
	`city_code` varchar(20),
	`requested_first_service` boolean NOT NULL DEFAULT true,
	`status` enum('pending_email_verification','email_verified','under_review','approved','rejected','duplicate') NOT NULL DEFAULT 'pending_email_verification',
	`review_notes` text,
	`reviewed_by_user_id` varchar(36),
	`reviewed_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `client_onboarding_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_verification_otps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`purpose` enum('company_onboarding_email') NOT NULL DEFAULT 'company_onboarding_email',
	`code_hash` varchar(255) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`attempts` int NOT NULL DEFAULT 0,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `email_verification_otps_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employee_zone_coverage` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`city_code` varchar(20) NOT NULL,
	`priority_order` int NOT NULL DEFAULT 1,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employee_zone_coverage_id` PRIMARY KEY(`id`),
	CONSTRAINT `employee_zone_coverage_employee_city_unique_idx` UNIQUE(`employee_id`,`city_code`)
);
--> statement-breakpoint
ALTER TABLE `client_company_users` ADD `invited_by_user_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `client_company_users` ADD `is_primary_contact` boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE `client_companies` ADD `account_status` enum('pending_verification','active','suspended','rejected') NOT NULL DEFAULT 'pending_verification';
--> statement-breakpoint
ALTER TABLE `client_companies` ADD `approved_at` timestamp;
--> statement-breakpoint
ALTER TABLE `client_companies` ADD `approved_by_user_id` varchar(36);
--> statement-breakpoint
ALTER TABLE `client_companies` ADD `onboarding_source` enum('self_service','invited','internal') NOT NULL DEFAULT 'internal';
--> statement-breakpoint
ALTER TABLE `client_companies` ADD `rejected_at` timestamp;
--> statement-breakpoint
ALTER TABLE `client_companies` ADD `rejection_reason` text;
--> statement-breakpoint
ALTER TABLE `client_companies` ADD `verified_at` timestamp;
--> statement-breakpoint
ALTER TABLE `client_companies` ADD CONSTRAINT `client_companies_approved_by_user_id_users_id_fk` FOREIGN KEY (`approved_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `client_company_users` ADD CONSTRAINT `client_company_users_invited_by_user_id_users_id_fk` FOREIGN KEY (`invited_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `client_onboarding_requests` ADD CONSTRAINT `client_onb_req_comp_fk` FOREIGN KEY (`client_company_id`) REFERENCES `client_companies`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `client_onboarding_requests` ADD CONSTRAINT `client_onb_req_admin_fk` FOREIGN KEY (`admin_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `client_onboarding_requests` ADD CONSTRAINT `client_onb_req_rev_fk` FOREIGN KEY (`reviewed_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `email_verification_otps` ADD CONSTRAINT `email_verification_otps_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `employee_zone_coverage` ADD CONSTRAINT `emp_zone_cov_emp_fk` FOREIGN KEY (`employee_id`) REFERENCES `employee_profiles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `client_companies_account_status_idx` ON `client_companies` (`account_status`);
--> statement-breakpoint
CREATE INDEX `client_onboarding_requests_status_idx` ON `client_onboarding_requests` (`status`);
--> statement-breakpoint
CREATE INDEX `client_onboarding_requests_company_idx` ON `client_onboarding_requests` (`client_company_id`);
--> statement-breakpoint
CREATE INDEX `client_onboarding_requests_admin_idx` ON `client_onboarding_requests` (`admin_user_id`);
--> statement-breakpoint
CREATE INDEX `email_verification_otps_user_idx` ON `email_verification_otps` (`user_id`);
--> statement-breakpoint
CREATE INDEX `email_verification_otps_active_idx` ON `email_verification_otps` (`user_id`,`purpose`,`is_active`);
--> statement-breakpoint
CREATE INDEX `employee_zone_coverage_city_idx` ON `employee_zone_coverage` (`city_code`,`active`);
