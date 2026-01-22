-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- APPLICATIONS TABLE
-- ============================================
CREATE TABLE applications (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,

    -- Visa Details
    visa_type TEXT NOT NULL CHECK (visa_type IN ('tourist', 'business', 'student', 'work')),
    destination_country TEXT NOT NULL,
    purpose TEXT NOT NULL,
    travel_date DATE NOT NULL,
    duration TEXT NOT NULL,

    -- Personal Information
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    date_of_birth DATE NOT NULL,
    passport_number TEXT NOT NULL UNIQUE,
    nationality TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,

    -- OCR Data
    ocr_data JSONB,

    -- Status
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected', 'additional_info_required')),

    -- Vendor/Admin assignment
    assigned_to UUID REFERENCES auth.users(id) ON DELETE SET NULL,

    -- Timestamps
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Metadata
    source_ip TEXT,
    user_agent TEXT
);

-- ============================================
-- STATUS LOGS TABLE
-- ============================================
CREATE TABLE status_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    application_id UUID REFERENCES applications(id) ON DELETE CASCADE,
    old_status TEXT,
    new_status TEXT NOT NULL,
    changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    change_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- APPLICATION NOTES TABLE
-- ============================================
CREATE TABLE application_notes (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    application_id UUID REFERENCES applications(id) ON DELETE CASCADE,
    note TEXT NOT NULL,
    is_internal BOOLEAN DEFAULT true,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- USER ROLES TABLE
-- ============================================
CREATE TABLE user_roles (
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('admin', 'vendor', 'applicant')),
    permissions JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- COUNTRIES TABLE
-- ============================================
CREATE TABLE countries (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

    -- Basic Info
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    iso3 TEXT UNIQUE,
    numeric_code INTEGER UNIQUE,

    -- Visa & Regional Info
    region TEXT,
    subregion TEXT,
    continent TEXT,

    -- Status
    is_active BOOLEAN DEFAULT true,
    requires_visa BOOLEAN DEFAULT true,

    -- Display Settings
    display_order INTEGER DEFAULT 0,
    flag_url TEXT,

    -- Metadata
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- VISA TYPES TABLE
-- ============================================
CREATE TABLE visa_types (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

    country_id UUID REFERENCES countries(id) ON DELETE CASCADE,

    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT,

    -- Requirements
    processing_days INTEGER DEFAULT 30,
    fee_amount DECIMAL(10, 2),
    fee_currency TEXT DEFAULT 'USD',

    -- Required Documents (JSON array)
    required_documents JSONB DEFAULT '[]',

    -- Form Fields Configuration (JSON)
    form_fields JSONB DEFAULT '{}',

    -- Display
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,

    -- Metadata
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    UNIQUE(country_id, slug)
);

-- ============================================
-- INDEXES
-- ============================================

-- Applications indexes
CREATE INDEX idx_applications_user_id ON applications(user_id);
CREATE INDEX idx_applications_status ON applications(status);
CREATE INDEX idx_applications_submitted_at ON applications(submitted_at DESC);
CREATE INDEX idx_applications_assigned_to ON applications(assigned_to);
CREATE INDEX idx_applications_passport_number ON applications(passport_number);

-- Status logs indexes
CREATE INDEX idx_status_logs_application_id ON status_logs(application_id);
CREATE INDEX idx_status_logs_created_at ON status_logs(created_at DESC);

-- Notes indexes
CREATE INDEX idx_application_notes_application_id ON application_notes(application_id);
CREATE INDEX idx_application_notes_created_at ON application_notes(created_at DESC);

-- Countries indexes
CREATE INDEX idx_countries_code ON countries(code);
CREATE INDEX idx_countries_is_active ON countries(is_active);
CREATE INDEX idx_countries_display_order ON countries(display_order);

-- Visa types indexes
CREATE INDEX idx_visa_types_country_id ON visa_types(country_id);
CREATE INDEX idx_visa_types_is_active ON visa_types(is_active);
CREATE INDEX idx_visa_types_slug ON visa_types(slug);

-- Composite indexes for common queries
CREATE INDEX idx_applications_status_date ON applications(status, submitted_at DESC);
CREATE INDEX idx_applications_user_status ON applications(user_id, status);

-- ============================================
-- FUNCTIONS AND TRIGGERS
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_applications_updated_at
    BEFORE UPDATE ON applications
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_roles_updated_at
    BEFORE UPDATE ON user_roles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_countries_updated_at
    BEFORE UPDATE ON countries
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_visa_types_updated_at
    BEFORE UPDATE ON visa_types
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to create status log on status change
CREATE OR REPLACE FUNCTION log_status_change()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
        INSERT INTO status_logs (
            application_id,
            old_status,
            new_status,
            changed_by,
            change_reason
        ) VALUES (
            NEW.id,
            OLD.status,
            NEW.status,
            NEW.updated_by,
            NEW.status_change_reason
        );
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Add updated_by and status_change_reason columns to applications
ALTER TABLE applications ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS status_change_reason TEXT;

-- Trigger for automatic status logging
DROP TRIGGER IF EXISTS log_application_status_change ON applications;
CREATE TRIGGER log_application_status_change
    BEFORE UPDATE OF status ON applications
    FOR EACH ROW
    EXECUTE FUNCTION log_status_change();

-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================

-- Enable RLS on all tables
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE status_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE application_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE visa_types ENABLE ROW LEVEL SECURITY;

-- Applications policies
CREATE POLICY "Public can insert applications"
    ON applications FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Admins can view all applications"
    ON applications FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Vendors can view assigned applications"
    ON applications FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'vendor'
        ) AND assigned_to = auth.uid()
    );

CREATE POLICY "Users can view own applications"
    ON applications FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "Admins can update all applications"
    ON applications FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role IN ('admin', 'vendor')
        )
    );

-- Countries policies
CREATE POLICY "Everyone can view active countries"
    ON countries FOR SELECT
    USING (is_active = true);

CREATE POLICY "Admins can view all countries"
    ON countries FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can insert countries"
    ON countries FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can update countries"
    ON countries FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can delete countries"
    ON countries FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

-- Visa types policies
CREATE POLICY "Everyone can view active visa types"
    ON visa_types FOR SELECT
    USING (is_active = true);

CREATE POLICY "Admins can view all visa types"
    ON visa_types FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can insert visa types"
    ON visa_types FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can update visa types"
    ON visa_types FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can delete visa types"
    ON visa_types FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

-- Status logs policies
CREATE POLICY "Authenticated users can view status logs"
    ON status_logs FOR SELECT
    USING (true);

CREATE POLICY "System can insert status logs"
    ON status_logs FOR INSERT
    WITH CHECK (true);

-- Notes policies
CREATE POLICY "Admins can view all notes"
    ON application_notes FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role IN ('admin', 'vendor')
        )
    );

CREATE POLICY "Admins can insert notes"
    ON application_notes FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role IN ('admin', 'vendor')
        )
    );

-- User roles policies
CREATE POLICY "Users can view own role"
    ON user_roles FOR SELECT
    USING (user_id = auth.uid());

CREATE POLICY "Admins can view all roles"
    ON user_roles FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can insert roles"
    ON user_roles FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can update roles"
    ON user_roles FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );
