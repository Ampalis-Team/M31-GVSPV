-- One database per service (database per service): in the PoC they share one PostgreSQL server.
-- PostgreSQL runs this file only when its data volume is empty, that is at the first start.
CREATE DATABASE identity;
CREATE DATABASE catalog;
CREATE DATABASE vehicles;
CREATE DATABASE appointments;
CREATE DATABASE recalls;
CREATE DATABASE notifications;
