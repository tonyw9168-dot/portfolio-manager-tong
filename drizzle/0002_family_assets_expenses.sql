CREATE TABLE IF NOT EXISTS `real_estate` (
  `id` int AUTO_INCREMENT NOT NULL,
  `name` varchar(128) NOT NULL,
  `propertyType` varchar(32) NOT NULL DEFAULT '住宅',
  `address` varchar(256),
  `area` decimal(10,2),
  `purchaseDate` date,
  `purchasePrice` decimal(18,2),
  `currentValue` decimal(18,2) NOT NULL,
  `currency` varchar(8) NOT NULL DEFAULT 'CNY',
  `ownership` varchar(128),
  `loanBalance` decimal(18,2),
  `monthlyPayment` decimal(18,2),
  `notes` text,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE now(),
  CONSTRAINT `real_estate_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `major_expenses` (
  `id` int AUTO_INCREMENT NOT NULL,
  `expenseDate` date NOT NULL,
  `title` varchar(128) NOT NULL,
  `category` varchar(32) NOT NULL,
  `amount` decimal(18,2) NOT NULL,
  `currency` varchar(8) NOT NULL DEFAULT 'CNY',
  `paymentMethod` varchar(64),
  `familyMember` varchar(64),
  `isRecurring` boolean NOT NULL DEFAULT false,
  `notes` text,
  `createdAt` timestamp NOT NULL DEFAULT (now()),
  `updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE now(),
  CONSTRAINT `major_expenses_id` PRIMARY KEY(`id`)
);
