CREATE TABLE `audit_logs` (
	`id` varchar(36) NOT NULL,
	`actor_user_id` varchar(36),
	`module_code` varchar(80) NOT NULL,
	`action_code` varchar(80) NOT NULL,
	`entity_type` varchar(80) NOT NULL,
	`entity_id` varchar(36),
	`summary` text,
	`previous_values` json,
	`next_values` json,
	`ip_address` varchar(45),
	`user_agent` varchar(500),
	`occurred_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `client_companies` (
	`id` varchar(36) NOT NULL,
	`legal_name` varchar(180) NOT NULL,
	`trade_name` varchar(180),
	`tax_id` varchar(40) NOT NULL,
	`contact_name` varchar(150),
	`contact_email` varchar(255),
	`contact_phone` varchar(30),
	`department_code` varchar(20),
	`city_code` varchar(20),
	`address` text,
	`notes` text,
	`created_by_user_id` varchar(36),
	`account_manager_user_id` varchar(36),
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `client_companies_id` PRIMARY KEY(`id`),
	CONSTRAINT `client_companies_tax_id_unique_idx` UNIQUE(`tax_id`)
);
--> statement-breakpoint
CREATE TABLE `client_company_users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`client_company_id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`scope_label` varchar(80),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `client_company_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `client_company_users_unique_idx` UNIQUE(`client_company_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `destination_entities` (
	`id` varchar(36) NOT NULL,
	`name` varchar(180) NOT NULL,
	`entity_type` enum('court','tribunal','notary','chamber_of_commerce','public_entity','private_office') NOT NULL,
	`department_code` varchar(20),
	`city_code` varchar(20),
	`address` text,
	`contact_name` varchar(150),
	`contact_phone` varchar(30),
	`contact_email` varchar(255),
	`notes` text,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_by_user_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `destination_entities_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `document_custody_events` (
	`id` varchar(36) NOT NULL,
	`service_id` varchar(36) NOT NULL,
	`evidence_id` varchar(36),
	`event_code` varchar(80) NOT NULL,
	`from_user_id` varchar(36),
	`to_user_id` varchar(36),
	`from_name_snapshot` varchar(150),
	`to_name_snapshot` varchar(150),
	`from_external_party_name` varchar(150),
	`to_external_party_name` varchar(150),
	`notes` text,
	`occurred_at` timestamp NOT NULL DEFAULT (now()),
	`created_by_user_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `document_custody_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employee_profiles` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`employee_code` varchar(40) NOT NULL,
	`document_type` varchar(30) NOT NULL,
	`document_number` varchar(40) NOT NULL,
	`phone` varchar(30),
	`coordinator_user_id` varchar(36),
	`employment_status` enum('active','inactive','suspended') NOT NULL DEFAULT 'active',
	`can_handle_confidential_docs` boolean NOT NULL DEFAULT false,
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employee_profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `employee_profiles_user_unique_idx` UNIQUE(`user_id`),
	CONSTRAINT `employee_profiles_code_unique_idx` UNIQUE(`employee_code`),
	CONSTRAINT `employee_profiles_document_unique_idx` UNIQUE(`document_type`,`document_number`)
);
--> statement-breakpoint
CREATE TABLE `modulos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(80) NOT NULL,
	`nombre` varchar(100) NOT NULL,
	`descripcion` text,
	`activo` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `modulos_id` PRIMARY KEY(`id`),
	CONSTRAINT `modulos_code_unique_idx` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `password_reset_otps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`code_hash` varchar(255) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`attempts` int NOT NULL DEFAULT 0,
	`used_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `password_reset_otps_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `permisos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(120) NOT NULL,
	`nombre` varchar(120) NOT NULL,
	`descripcion` text,
	`modulo_id` int,
	`activo` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `permisos_id` PRIMARY KEY(`id`),
	CONSTRAINT `permisos_code_unique_idx` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(80) NOT NULL,
	`nombre` varchar(100) NOT NULL,
	`descripcion` text,
	`is_system` boolean NOT NULL DEFAULT true,
	`activo` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `roles_id` PRIMARY KEY(`id`),
	CONSTRAINT `roles_code_unique_idx` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `roles_permisos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`rol_id` int NOT NULL,
	`permiso_id` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `roles_permisos_id` PRIMARY KEY(`id`),
	CONSTRAINT `roles_permisos_role_permission_unique_idx` UNIQUE(`rol_id`,`permiso_id`)
);
--> statement-breakpoint
CREATE TABLE `security_events` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36),
	`event_type` varchar(80) NOT NULL,
	`email` varchar(255),
	`success` boolean NOT NULL DEFAULT false,
	`ip_address` varchar(45),
	`user_agent` varchar(500),
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `security_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_assignments` (
	`id` varchar(36) NOT NULL,
	`service_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`assigned_by_user_id` varchar(36) NOT NULL,
	`assignment_status` enum('assigned','accepted','in_progress','completed','cancelled','rejected') NOT NULL DEFAULT 'assigned',
	`assigned_at` timestamp NOT NULL DEFAULT (now()),
	`accepted_at` timestamp,
	`started_at` timestamp,
	`ended_at` timestamp,
	`notes` text,
	`rejection_reason` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `service_assignments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_attachments` (
	`id` varchar(36) NOT NULL,
	`service_id` varchar(36) NOT NULL,
	`uploaded_by_user_id` varchar(36),
	`storage_key` varchar(500) NOT NULL,
	`original_file_name` varchar(255) NOT NULL,
	`mime_type` varchar(120) NOT NULL,
	`file_size_bytes` int NOT NULL,
	`document_category_code` varchar(80),
	`notes` text,
	`is_confidential` boolean NOT NULL DEFAULT false,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `service_attachments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_evidences` (
	`id` varchar(36) NOT NULL,
	`service_id` varchar(36) NOT NULL,
	`timeline_event_id` varchar(36),
	`assignment_id` varchar(36),
	`created_by_user_id` varchar(36) NOT NULL,
	`evidence_type` enum('photo','signature','attachment','receipt','location_checkin','observation') NOT NULL,
	`storage_key` varchar(500),
	`original_file_name` varchar(255),
	`mime_type` varchar(120),
	`file_size_bytes` int,
	`signature_signer_name` varchar(150),
	`received_by_name` varchar(150),
	`received_by_document` varchar(50),
	`notes` text,
	`captured_at` timestamp NOT NULL DEFAULT (now()),
	`latitude` decimal(10,7),
	`longitude` decimal(10,7),
	`accuracy_meters` decimal(8,2),
	`metadata` json,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `service_evidences_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_incidents` (
	`id` varchar(36) NOT NULL,
	`service_id` varchar(36) NOT NULL,
	`assignment_id` varchar(36),
	`reported_by_user_id` varchar(36) NOT NULL,
	`resolved_by_user_id` varchar(36),
	`incident_type_code` varchar(80) NOT NULL,
	`severity` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
	`description` text NOT NULL,
	`resolution_notes` text,
	`occurred_at` timestamp NOT NULL DEFAULT (now()),
	`resolved_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `service_incidents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_locations` (
	`id` varchar(36) NOT NULL,
	`service_id` varchar(36) NOT NULL,
	`assignment_id` varchar(36),
	`recorded_by_user_id` varchar(36),
	`source` enum('gps','manual','network') NOT NULL DEFAULT 'gps',
	`latitude` decimal(10,7) NOT NULL,
	`longitude` decimal(10,7) NOT NULL,
	`accuracy_meters` decimal(8,2),
	`address_snapshot` text,
	`recorded_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `service_locations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_status_catalog` (
	`code` varchar(50) NOT NULL,
	`name` varchar(100) NOT NULL,
	`description` text,
	`color_hex` varchar(20),
	`is_terminal` boolean NOT NULL DEFAULT false,
	`display_order` int NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `service_status_catalog_code` PRIMARY KEY(`code`)
);
--> statement-breakpoint
CREATE TABLE `service_timeline` (
	`id` varchar(36) NOT NULL,
	`service_id` varchar(36) NOT NULL,
	`assignment_id` varchar(36),
	`actor_user_id` varchar(36),
	`event_type_code` varchar(80) NOT NULL,
	`from_status_code` varchar(50),
	`to_status_code` varchar(50),
	`title` varchar(180) NOT NULL,
	`description` text,
	`payload` json,
	`occurred_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `service_timeline_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `service_types` (
	`id` int AUTO_INCREMENT NOT NULL,
	`code` varchar(80) NOT NULL,
	`name` varchar(120) NOT NULL,
	`description` text,
	`requires_evidence` boolean NOT NULL DEFAULT true,
	`requires_signature` boolean NOT NULL DEFAULT false,
	`requires_location` boolean NOT NULL DEFAULT true,
	`requires_custody` boolean NOT NULL DEFAULT false,
	`active` boolean NOT NULL DEFAULT true,
	`created_by_user_id` varchar(36),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `service_types_id` PRIMARY KEY(`id`),
	CONSTRAINT `service_types_code_unique_idx` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `services` (
	`id` varchar(36) NOT NULL,
	`service_number` varchar(40) NOT NULL,
	`client_company_id` varchar(36) NOT NULL,
	`service_type_id` int NOT NULL,
	`destination_entity_id` varchar(36) NOT NULL,
	`title` varchar(180) NOT NULL,
	`description` text,
	`reference_number` varchar(80),
	`priority_code` enum('low','medium','high','urgent') NOT NULL DEFAULT 'medium',
	`status_code` varchar(50) NOT NULL,
	`requested_at` timestamp NOT NULL DEFAULT (now()),
	`scheduled_for` timestamp,
	`due_at` timestamp,
	`completed_at` timestamp,
	`is_confidential` boolean NOT NULL DEFAULT false,
	`requires_physical_custody` boolean NOT NULL DEFAULT false,
	`pickup_address` text,
	`destination_address` text,
	`current_assignment_id` varchar(36),
	`created_by_user_id` varchar(36) NOT NULL,
	`coordinator_user_id` varchar(36),
	`last_status_changed_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `services_id` PRIMARY KEY(`id`),
	CONSTRAINT `services_number_unique_idx` UNIQUE(`service_number`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`expires_at` timestamp NOT NULL,
	`revoked_at` timestamp,
	`ip_address` varchar(45),
	`user_agent` varchar(500),
	`device_id` varchar(191),
	`refresh_token` varchar(64),
	`refresh_expires_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_refresh_token_unique_idx` UNIQUE(`refresh_token`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`name` varchar(150),
	`rol_id` int,
	`is_active` boolean NOT NULL DEFAULT true,
	`email_verified` boolean NOT NULL DEFAULT false,
	`last_login_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique_idx` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_actor_user_id_users_id_fk` FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `client_companies` ADD CONSTRAINT `client_companies_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `client_companies` ADD CONSTRAINT `client_companies_account_manager_user_id_users_id_fk` FOREIGN KEY (`account_manager_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `client_company_users` ADD CONSTRAINT `client_company_users_client_company_id_client_companies_id_fk` FOREIGN KEY (`client_company_id`) REFERENCES `client_companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `client_company_users` ADD CONSTRAINT `client_company_users_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `destination_entities` ADD CONSTRAINT `destination_entities_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `document_custody_events` ADD CONSTRAINT `document_custody_events_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `document_custody_events` ADD CONSTRAINT `document_custody_events_evidence_id_service_evidences_id_fk` FOREIGN KEY (`evidence_id`) REFERENCES `service_evidences`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `document_custody_events` ADD CONSTRAINT `document_custody_events_from_user_id_users_id_fk` FOREIGN KEY (`from_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `document_custody_events` ADD CONSTRAINT `document_custody_events_to_user_id_users_id_fk` FOREIGN KEY (`to_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `document_custody_events` ADD CONSTRAINT `document_custody_events_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `employee_profiles` ADD CONSTRAINT `employee_profiles_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `employee_profiles` ADD CONSTRAINT `employee_profiles_coordinator_user_id_users_id_fk` FOREIGN KEY (`coordinator_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `password_reset_otps` ADD CONSTRAINT `password_reset_otps_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `permisos` ADD CONSTRAINT `permisos_modulo_id_modulos_id_fk` FOREIGN KEY (`modulo_id`) REFERENCES `modulos`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `roles_permisos` ADD CONSTRAINT `roles_permisos_rol_id_roles_id_fk` FOREIGN KEY (`rol_id`) REFERENCES `roles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `roles_permisos` ADD CONSTRAINT `roles_permisos_permiso_id_permisos_id_fk` FOREIGN KEY (`permiso_id`) REFERENCES `permisos`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `security_events` ADD CONSTRAINT `security_events_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_assignments` ADD CONSTRAINT `service_assignments_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_assignments` ADD CONSTRAINT `service_assignments_employee_id_employee_profiles_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employee_profiles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_assignments` ADD CONSTRAINT `service_assignments_assigned_by_user_id_users_id_fk` FOREIGN KEY (`assigned_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_attachments` ADD CONSTRAINT `service_attachments_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_attachments` ADD CONSTRAINT `service_attachments_uploaded_by_user_id_users_id_fk` FOREIGN KEY (`uploaded_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_evidences` ADD CONSTRAINT `service_evidences_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_evidences` ADD CONSTRAINT `service_evidences_timeline_event_id_service_timeline_id_fk` FOREIGN KEY (`timeline_event_id`) REFERENCES `service_timeline`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_evidences` ADD CONSTRAINT `service_evidences_assignment_id_service_assignments_id_fk` FOREIGN KEY (`assignment_id`) REFERENCES `service_assignments`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_evidences` ADD CONSTRAINT `service_evidences_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_incidents` ADD CONSTRAINT `service_incidents_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_incidents` ADD CONSTRAINT `service_incidents_assignment_id_service_assignments_id_fk` FOREIGN KEY (`assignment_id`) REFERENCES `service_assignments`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_incidents` ADD CONSTRAINT `service_incidents_reported_by_user_id_users_id_fk` FOREIGN KEY (`reported_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_incidents` ADD CONSTRAINT `service_incidents_resolved_by_user_id_users_id_fk` FOREIGN KEY (`resolved_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_locations` ADD CONSTRAINT `service_locations_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_locations` ADD CONSTRAINT `service_locations_assignment_id_service_assignments_id_fk` FOREIGN KEY (`assignment_id`) REFERENCES `service_assignments`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_locations` ADD CONSTRAINT `service_locations_recorded_by_user_id_users_id_fk` FOREIGN KEY (`recorded_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_timeline` ADD CONSTRAINT `service_timeline_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_timeline` ADD CONSTRAINT `service_timeline_assignment_id_service_assignments_id_fk` FOREIGN KEY (`assignment_id`) REFERENCES `service_assignments`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_timeline` ADD CONSTRAINT `service_timeline_actor_user_id_users_id_fk` FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `service_types` ADD CONSTRAINT `service_types_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `services` ADD CONSTRAINT `services_client_company_id_client_companies_id_fk` FOREIGN KEY (`client_company_id`) REFERENCES `client_companies`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `services` ADD CONSTRAINT `services_service_type_id_service_types_id_fk` FOREIGN KEY (`service_type_id`) REFERENCES `service_types`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `services` ADD CONSTRAINT `services_destination_entity_id_destination_entities_id_fk` FOREIGN KEY (`destination_entity_id`) REFERENCES `destination_entities`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `services` ADD CONSTRAINT `services_status_code_service_status_catalog_code_fk` FOREIGN KEY (`status_code`) REFERENCES `service_status_catalog`(`code`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `services` ADD CONSTRAINT `services_created_by_user_id_users_id_fk` FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `services` ADD CONSTRAINT `services_coordinator_user_id_users_id_fk` FOREIGN KEY (`coordinator_user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_rol_id_roles_id_fk` FOREIGN KEY (`rol_id`) REFERENCES `roles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `audit_logs_actor_idx` ON `audit_logs` (`actor_user_id`);--> statement-breakpoint
CREATE INDEX `audit_logs_entity_idx` ON `audit_logs` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `audit_logs_module_idx` ON `audit_logs` (`module_code`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `client_companies_legal_name_idx` ON `client_companies` (`legal_name`);--> statement-breakpoint
CREATE INDEX `client_companies_account_manager_idx` ON `client_companies` (`account_manager_user_id`);--> statement-breakpoint
CREATE INDEX `client_company_users_user_idx` ON `client_company_users` (`user_id`);--> statement-breakpoint
CREATE INDEX `destination_entities_type_city_idx` ON `destination_entities` (`entity_type`,`city_code`);--> statement-breakpoint
CREATE INDEX `destination_entities_name_idx` ON `destination_entities` (`name`);--> statement-breakpoint
CREATE INDEX `document_custody_events_service_occurred_idx` ON `document_custody_events` (`service_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `employee_profiles_coordinator_idx` ON `employee_profiles` (`coordinator_user_id`);--> statement-breakpoint
CREATE INDEX `password_reset_otps_user_idx` ON `password_reset_otps` (`user_id`);--> statement-breakpoint
CREATE INDEX `password_reset_otps_user_active_idx` ON `password_reset_otps` (`user_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `roles_permisos_role_idx` ON `roles_permisos` (`rol_id`);--> statement-breakpoint
CREATE INDEX `security_events_user_idx` ON `security_events` (`user_id`);--> statement-breakpoint
CREATE INDEX `security_events_type_idx` ON `security_events` (`event_type`,`created_at`);--> statement-breakpoint
CREATE INDEX `service_assignments_employee_status_idx` ON `service_assignments` (`employee_id`,`assignment_status`,`assigned_at`);--> statement-breakpoint
CREATE INDEX `service_assignments_service_idx` ON `service_assignments` (`service_id`,`assigned_at`);--> statement-breakpoint
CREATE INDEX `service_attachments_service_idx` ON `service_attachments` (`service_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `service_evidences_service_captured_idx` ON `service_evidences` (`service_id`,`captured_at`);--> statement-breakpoint
CREATE INDEX `service_evidences_assignment_idx` ON `service_evidences` (`assignment_id`);--> statement-breakpoint
CREATE INDEX `service_incidents_service_occurred_idx` ON `service_incidents` (`service_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `service_incidents_severity_idx` ON `service_incidents` (`severity`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `service_locations_service_recorded_idx` ON `service_locations` (`service_id`,`recorded_at`);--> statement-breakpoint
CREATE INDEX `service_locations_assignment_idx` ON `service_locations` (`assignment_id`);--> statement-breakpoint
CREATE INDEX `service_status_catalog_order_idx` ON `service_status_catalog` (`display_order`);--> statement-breakpoint
CREATE INDEX `service_timeline_service_occurred_idx` ON `service_timeline` (`service_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `service_timeline_actor_idx` ON `service_timeline` (`actor_user_id`);--> statement-breakpoint
CREATE INDEX `service_types_name_idx` ON `service_types` (`name`);--> statement-breakpoint
CREATE INDEX `services_client_status_due_idx` ON `services` (`client_company_id`,`status_code`,`due_at`);--> statement-breakpoint
CREATE INDEX `services_coordinator_status_priority_idx` ON `services` (`coordinator_user_id`,`status_code`,`priority_code`);--> statement-breakpoint
CREATE INDEX `services_type_status_idx` ON `services` (`service_type_id`,`status_code`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `users_role_idx` ON `users` (`rol_id`);