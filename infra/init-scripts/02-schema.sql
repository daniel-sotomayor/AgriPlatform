-- Agricultural Platform - Initial Schema
-- Core tables for the multi-agent system

-- =============================================
-- USERS AND AUTHENTICATION
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'farmer' CHECK (role IN ('farmer', 'government', 'researcher', 'admin')),
    phone VARCHAR(50),
    locale VARCHAR(10) DEFAULT 'es',
    google_id VARCHAR(64) UNIQUE,
    avatar VARCHAR(512),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_login_at TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT true,
    email_verified BOOLEAN DEFAULT false
);

CREATE INDEX idx_users_email ON agricultural.users(email);
CREATE INDEX idx_users_role ON agricultural.users(role);

-- =============================================
-- SUBSCRIPTIONS
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES agricultural.users(id) ON DELETE CASCADE,
    plan VARCHAR(50) NOT NULL DEFAULT 'demo' CHECK (plan IN ('demo', 'producer', 'producer_plus', 'institutional')),
    status VARCHAR(50) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'expired', 'pending')),
    start_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    end_date TIMESTAMP WITH TIME ZONE,
    payment_method VARCHAR(50),
    payment_reference VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_user ON agricultural.subscriptions(user_id);
CREATE INDEX idx_subscriptions_plan ON agricultural.subscriptions(plan);

-- =============================================
-- CROPS (Master Data)
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.crops (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    scientific_name VARCHAR(255),
    kc_initial DECIMAL(5,3),  -- Crop coefficient initial stage
    kc_mid DECIMAL(5,3),      -- Crop coefficient mid-season
    kc_late DECIMAL(5,3),     -- Crop coefficient late season
    cycle_days INTEGER,        -- Growth cycle in days
    temp_optimal_min DECIMAL(5,2),
    temp_optimal_max DECIMAL(5,2),
    humidity_optimal DECIMAL(5,2),
    root_depth_m DECIMAL(5,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert common crops for Venezuela/LatAm
INSERT INTO agricultural.crops (name, scientific_name, kc_initial, kc_mid, kc_late, cycle_days, temp_optimal_min, temp_optimal_max) VALUES
('Maíz', 'Zea mays', 0.3, 1.15, 0.65, 120, 18, 32),
('Arroz', 'Oryza sativa', 1.05, 1.2, 0.9, 150, 20, 35),
('Papa', 'Solanum tuberosum', 0.5, 1.15, 0.75, 120, 15, 22),
('Café', 'Coffea arabica', 0.5, 1.05, 0.9, 365, 18, 26),
('Cacao', 'Theobroma cacao', 0.5, 1.0, 0.85, 365, 22, 32),
('Tomate', 'Solanum lycopersicum', 0.6, 1.15, 0.8, 135, 18, 29),
('Frijol', 'Phaseolus vulgaris', 0.4, 1.1, 0.6, 90, 18, 30),
('Yuca', 'Manihot esculenta', 0.4, 1.05, 0.7, 365, 22, 29),
('Plátano', 'Musa paradisiaca', 0.4, 1.2, 1.0, 365, 25, 35),
('Sorgo', 'Sorghum bicolor', 0.35, 1.1, 0.55, 120, 20, 34);

-- =============================================
-- PARCELS (User Fields)
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.parcels (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES agricultural.users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    geometry GEOMETRY(POLYGON, 4326) NOT NULL,
    area_ha DECIMAL(10,4) GENERATED ALWAYS AS (ST_Area(geometry::geography) / 10000) STORED,
    crop_id UUID REFERENCES agricultural.crops(id),
    soil_type VARCHAR(100),
    irrigation_method VARCHAR(100),
    elevation_m DECIMAL(7,2),
    slope_percent DECIMAL(5,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_parcels_user ON agricultural.parcels(user_id);
CREATE INDEX idx_parcels_geometry ON agricultural.parcels USING GIST(geometry);
CREATE INDEX idx_parcels_crop ON agricultural.parcels(crop_id);

-- =============================================
-- WEATHER DATA (TimescaleDB hypertable)
-- =============================================

CREATE TABLE IF NOT EXISTS timeseries.weather_data (
    time TIMESTAMP WITH TIME ZONE NOT NULL,
    latitude DECIMAL(9,6) NOT NULL,
    longitude DECIMAL(9,6) NOT NULL,
    temperature_2m DECIMAL(5,2),
    humidity_2m DECIMAL(5,2),
    precipitation_mm DECIMAL(8,2),
    solar_radiation_wm2 DECIMAL(7,2),
    wind_speed_2m DECIMAL(5,2),
    wind_direction_deg DECIMAL(5,2),
    soil_temperature_6cm DECIMAL(5,2),
    et0_fao56 DECIMAL(6,2),
    source VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Convert to TimescaleDB hypertable (requires extension)
-- SELECT create_hypertable('timeseries.weather_data', 'time');

CREATE INDEX idx_weather_location ON timeseries.weather_data(latitude, longitude);
CREATE INDEX idx_weather_time ON timeseries.weather_data(time DESC);

-- =============================================
-- IRRIGATION RECOMMENDATIONS
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.irrigation_recommendations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parcel_id UUID NOT NULL REFERENCES agricultural.parcels(id) ON DELETE CASCADE,
    recommendation_date DATE NOT NULL,
    etc_mm DECIMAL(6,2),           -- Crop evapotranspiration
    effective_rainfall_mm DECIMAL(6,2),
    net_irrigation_mm DECIMAL(6,2),
    gross_irrigation_mm DECIMAL(6,2),
    water_volume_liters DECIMAL(12,2),
    soil_moisture_percent DECIMAL(5,2),
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'applied', 'skipped', 'expired')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_irrigation_parcel ON agricultural.irrigation_recommendations(parcel_id);
CREATE INDEX idx_irrigation_date ON agricultural.irrigation_recommendations(recommendation_date DESC);

-- =============================================
-- ALERTS
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES agricultural.users(id) ON DELETE CASCADE,
    parcel_id UUID REFERENCES agricultural.parcels(id),
    alert_type VARCHAR(100) NOT NULL CHECK (alert_type IN (
        'drought_risk', 'heavy_rain', 'frost_risk', 'water_stress',
        'nitrogen_deficiency', 'pest_risk', 'disease_risk', 'erosion_risk',
        'irrigation_needed', 'system_info'
    )),
    severity VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (severity IN ('critical', 'warning', 'info')),
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    latitude DECIMAL(9,6),
    longitude DECIMAL(9,6),
    is_read BOOLEAN DEFAULT false,
    is_dismissed BOOLEAN DEFAULT false,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_alerts_user ON agricultural.alerts(user_id);
CREATE INDEX idx_alerts_parcel ON agricultural.alerts(parcel_id);
CREATE INDEX idx_alerts_type ON agricultural.alerts(alert_type);
CREATE INDEX idx_alerts_created ON agricultural.alerts(created_at DESC);

-- =============================================
-- SOIL DATA
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.soil_data (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parcel_id UUID REFERENCES agricultural.parcels(id) ON DELETE CASCADE,
    latitude DECIMAL(9,6) NOT NULL,
    longitude DECIMAL(9,6) NOT NULL,
    depth_cm VARCHAR(20) NOT NULL,  -- e.g., '0-5', '5-15', '15-30'
    ph DECIMAL(4,2),
    organic_carbon_gkg DECIMAL(6,2),
    clay_percent DECIMAL(5,2),
    sand_percent DECIMAL(5,2),
    silt_percent DECIMAL(5,2),
    cec_cmolkg DECIMAL(6,2),
    bulk_density_gcm3 DECIMAL(4,3),
    water_capacity_percent DECIMAL(5,2),
    source VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_soil_parcel ON agricultural.soil_data(parcel_id);
CREATE INDEX idx_soil_location ON agricultural.soil_data(latitude, longitude);

-- =============================================
-- CAPABILITY CLASSES (USDA)
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.soil_capability (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parcel_id UUID REFERENCES agricultural.parcels(id) ON DELETE CASCADE,
    latitude DECIMAL(9,6) NOT NULL,
    longitude DECIMAL(9,6) NOT NULL,
    capability_class INTEGER NOT NULL CHECK (capability_class BETWEEN 1 AND 8),
    subclass VARCHAR(10),
    limitation_factors TEXT[],
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_capability_parcel ON agricultural.soil_capability(parcel_id);

-- =============================================
-- CROP HEALTH MONITORING
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.crop_health (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parcel_id UUID NOT NULL REFERENCES agricultural.parcels(id) ON DELETE CASCADE,
    measurement_date DATE NOT NULL,
    ndvi DECIMAL(5,4),
    ndwi DECIMAL(5,4),
    savi DECIMAL(5,4),
    evi DECIMAL(5,4),
    ndre DECIMAL(5,4),
    lai DECIMAL(5,2),
    fapar DECIMAL(5,4),
    stress_level VARCHAR(20) CHECK (stress_level IN ('none', 'mild', 'moderate', 'severe')),
    stress_type VARCHAR(100),
    satellite_source VARCHAR(50),
    image_url VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_health_parcel ON agricultural.crop_health(parcel_id);
CREATE INDEX idx_health_date ON agricultural.crop_health(measurement_date DESC);

-- =============================================
-- FORECASTS
-- =============================================

CREATE TABLE IF NOT EXISTS timeseries.forecasts (
    time TIMESTAMP WITH TIME ZONE NOT NULL,
    latitude DECIMAL(9,6) NOT NULL,
    longitude DECIMAL(9,6) NOT NULL,
    forecast_type VARCHAR(50) NOT NULL CHECK (forecast_type IN ('daily', 'weekly', 'monthly', 'seasonal')),
    temperature_max DECIMAL(5,2),
    temperature_min DECIMAL(5,2),
    temperature_avg DECIMAL(5,2),
    precipitation_probability DECIMAL(5,2),
    precipitation_mm DECIMAL(8,2),
    humidity_percent DECIMAL(5,2),
    wind_speed_kmh DECIMAL(5,2),
    source VARCHAR(50) NOT NULL,
    model_name VARCHAR(100),
    confidence_score DECIMAL(3,2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_forecasts_location ON timeseries.forecasts(latitude, longitude);
CREATE INDEX idx_forecasts_time ON timeseries.forecasts(time ASC);

-- =============================================
-- NOTIFICATION HISTORY
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES agricultural.users(id) ON DELETE CASCADE,
    alert_id UUID REFERENCES agricultural.alerts(id),
    channel VARCHAR(50) NOT NULL CHECK (channel IN ('push', 'sms', 'email', 'in_app')),
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'read')),
    sent_at TIMESTAMP WITH TIME ZONE,
    delivered_at TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON agricultural.notifications(user_id);
CREATE INDEX idx_notifications_status ON agricultural.notifications(status);

-- =============================================
-- AUDIT LOG
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.audit_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES agricultural.users(id),
    action VARCHAR(100) NOT NULL,
    resource_type VARCHAR(100) NOT NULL,
    resource_id UUID,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_audit_user ON agricultural.audit_log(user_id);
CREATE INDEX idx_audit_action ON agricultural.audit_log(action);
CREATE INDEX idx_audit_created ON agricultural.audit_log(created_at DESC);

-- =============================================
-- TESTIMONIOS (landing pública)
-- =============================================

CREATE TABLE IF NOT EXISTS agricultural.testimonials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id VARCHAR(64) NOT NULL,
    author_name VARCHAR(120),
    rating INT NOT NULL CHECK (rating BETWEEN 1 AND 10),
    content TEXT NOT NULL,
    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_testimonials_created ON agricultural.testimonials(created_at DESC);
CREATE INDEX idx_testimonials_user ON agricultural.testimonials(user_id);

-- =============================================
-- FUNCTIONS AND TRIGGERS
-- =============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION agricultural.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON agricultural.users
    FOR EACH ROW EXECUTE FUNCTION agricultural.update_updated_at_column();

CREATE TRIGGER update_subscriptions_updated_at BEFORE UPDATE ON agricultural.subscriptions
    FOR EACH ROW EXECUTE FUNCTION agricultural.update_updated_at_column();

CREATE TRIGGER update_parcels_updated_at BEFORE UPDATE ON agricultural.parcels
    FOR EACH ROW EXECUTE FUNCTION agricultural.update_updated_at_column();
