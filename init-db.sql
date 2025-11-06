-- Initialize TimescaleDB extension and create shadow database
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Create shadow database for Prisma migrations
CREATE DATABASE trading_platform_shadow;
