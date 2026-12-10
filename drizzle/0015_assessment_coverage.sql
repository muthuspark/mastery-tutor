CREATE TABLE `question_coverage` (
	`question_id` text PRIMARY KEY NOT NULL,
	`objective_index` integer NOT NULL,
	`kind` text NOT NULL,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE cascade
);
