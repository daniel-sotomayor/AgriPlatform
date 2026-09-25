-- Agricultural Platform - Database Extensions
-- Run on first container startup

-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS postgis_topology;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable pg_trgm for text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Create custom schema
CREATE SCHEMA IF NOT EXISTS agricultural;
CREATE SCHEMA IF NOT EXISTS timeseries;

-- Grant permissions
GRANT ALL ON SCHEMA agricultural TO agri_user;
GRANT ALL ON SCHEMA timeseries TO agri_user;
