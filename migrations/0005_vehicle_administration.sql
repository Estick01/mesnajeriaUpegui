CREATE TABLE `vehicles` (
	`id` varchar(36) NOT NULL,
	`plate` varchar(20) NOT NULL,
	`type` enum('motorcycle','car','van','truck','bicycle','other') NOT NULL DEFAULT 'motorcycle',
	`brand` varchar(80),
	`model` varchar(80),
	`line` varchar(80),
	`year` int,
	`color` varchar(60),
	`capacity_kg` decimal(10,2),
	`status` enum('available','assigned','maintenance','inactive') NOT NULL DEFAULT 'available',
	`assigned_employee_id` varchar(36),
	`notes` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vehicles_id` PRIMARY KEY(`id`),
	CONSTRAINT `vehicles_plate_unique_idx` UNIQUE(`plate`)
);
--> statement-breakpoint
INSERT INTO `modulos` (`code`, `nombre`, `activo`) VALUES ('vehicles', 'Vehiculos', true)
ON DUPLICATE KEY UPDATE `nombre` = VALUES(`nombre`), `activo` = VALUES(`activo`);
--> statement-breakpoint
INSERT INTO `permisos` (`code`, `nombre`, `modulo_id`, `activo`)
SELECT 'vehicles.read', 'Ver vehiculos', m.`id`, true FROM `modulos` m WHERE m.`code` = 'vehicles'
ON DUPLICATE KEY UPDATE `nombre` = VALUES(`nombre`), `modulo_id` = VALUES(`modulo_id`), `activo` = VALUES(`activo`);
--> statement-breakpoint
INSERT INTO `permisos` (`code`, `nombre`, `modulo_id`, `activo`)
SELECT 'vehicles.create', 'Crear vehiculos', m.`id`, true FROM `modulos` m WHERE m.`code` = 'vehicles'
ON DUPLICATE KEY UPDATE `nombre` = VALUES(`nombre`), `modulo_id` = VALUES(`modulo_id`), `activo` = VALUES(`activo`);
--> statement-breakpoint
INSERT INTO `permisos` (`code`, `nombre`, `modulo_id`, `activo`)
SELECT 'vehicles.update', 'Actualizar vehiculos', m.`id`, true FROM `modulos` m WHERE m.`code` = 'vehicles'
ON DUPLICATE KEY UPDATE `nombre` = VALUES(`nombre`), `modulo_id` = VALUES(`modulo_id`), `activo` = VALUES(`activo`);
--> statement-breakpoint
INSERT IGNORE INTO `roles_permisos` (`rol_id`, `permiso_id`)
SELECT r.`id`, p.`id`
FROM `roles` r
INNER JOIN `permisos` p ON p.`code` IN ('vehicles.read', 'vehicles.create', 'vehicles.update')
WHERE r.`code` IN ('admin_super', 'admin_operaciones', 'coordinador_operativo');
--> statement-breakpoint
ALTER TABLE `vehicles` ADD CONSTRAINT `vehicles_assigned_employee_id_employee_profiles_id_fk` FOREIGN KEY (`assigned_employee_id`) REFERENCES `employee_profiles`(`id`) ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `vehicles_status_idx` ON `vehicles` (`status`);
--> statement-breakpoint
CREATE INDEX `vehicles_type_idx` ON `vehicles` (`type`);
--> statement-breakpoint
CREATE INDEX `vehicles_assigned_employee_idx` ON `vehicles` (`assigned_employee_id`);
