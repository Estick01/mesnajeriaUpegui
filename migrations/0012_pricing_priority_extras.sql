ALTER TABLE `pricing_settings` ADD `priority_low_extra` decimal(12,2) NOT NULL DEFAULT '0';
--> statement-breakpoint
ALTER TABLE `pricing_settings` ADD `priority_medium_extra` decimal(12,2) NOT NULL DEFAULT '3000';
--> statement-breakpoint
ALTER TABLE `pricing_settings` ADD `priority_high_extra` decimal(12,2) NOT NULL DEFAULT '8000';
--> statement-breakpoint
ALTER TABLE `pricing_settings` ADD `priority_urgent_extra` decimal(12,2) NOT NULL DEFAULT '12000';
