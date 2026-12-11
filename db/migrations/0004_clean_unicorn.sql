CREATE TABLE `consents` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`lead_id` bigint unsigned,
	`subject_hash` varchar(64) NOT NULL,
	`policy_version` varchar(16) NOT NULL,
	`granted_at` timestamp NOT NULL DEFAULT (now()),
	`revoked_at` timestamp,
	`ip` varchar(45),
	`source` varchar(64),
	CONSTRAINT `consents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `reviews` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`cottage_id` bigint unsigned,
	`author` varchar(128) NOT NULL,
	`rating` int,
	`text` text NOT NULL,
	`source` varchar(64) NOT NULL,
	`source_url` varchar(1024),
	`published_at` timestamp NOT NULL,
	`is_published` boolean NOT NULL DEFAULT true,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `reviews_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `cottages` ADD `slug` varchar(191);--> statement-breakpoint
ALTER TABLE `cottages` ADD `seo_lead` text;--> statement-breakpoint
ALTER TABLE `cottages` ADD `locality` varchar(128);--> statement-breakpoint
ALTER TABLE `cottages` ADD `near_water` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `cottages` ADD `party_friendly` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `cottages` ADD `kids_friendly` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `cottages` ADD `wedding_friendly` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `cottages` ADD `gated_community` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `cottages` ADD CONSTRAINT `uq_cottages_slug` UNIQUE(`slug`);--> statement-breakpoint
ALTER TABLE `consents` ADD CONSTRAINT `consents_lead_id_leads_id_fk` FOREIGN KEY (`lead_id`) REFERENCES `leads`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `reviews` ADD CONSTRAINT `reviews_cottage_id_cottages_id_fk` FOREIGN KEY (`cottage_id`) REFERENCES `cottages`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_reviews_cottage_published` ON `reviews` (`cottage_id`,`is_published`);--> statement-breakpoint
CREATE INDEX `idx_cottages_status_district` ON `cottages` (`status`,`district`);--> statement-breakpoint
CREATE INDEX `idx_cottages_status_locality` ON `cottages` (`status`,`locality`);