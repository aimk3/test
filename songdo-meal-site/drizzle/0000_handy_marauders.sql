CREATE TABLE `suggestions` (
	`id` text PRIMARY KEY NOT NULL,
	`category` text NOT NULL,
	`grade` integer,
	`class_number` integer,
	`content` text NOT NULL,
	`status` text DEFAULT 'received' NOT NULL,
	`created_at` integer NOT NULL
);
