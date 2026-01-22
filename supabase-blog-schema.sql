-- ============================================
-- BLOG SYSTEM DATABASE SCHEMA
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- BLOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS blogs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,

    -- Content
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    excerpt TEXT,
    content TEXT NOT NULL,
    featured_image TEXT,

    -- SEO
    meta_title TEXT,
    meta_description TEXT,
    meta_keywords TEXT[],

    -- categorization
    category TEXT NOT NULL DEFAULT 'general',
    tags TEXT[] DEFAULT '{}',

    -- Publishing
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    published_at TIMESTAMP WITH TIME ZONE,
    author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

    -- Engagement
    view_count INTEGER DEFAULT 0,
    like_count INTEGER DEFAULT 0,
    comment_count INTEGER DEFAULT 0,

    -- Featured
    is_featured BOOLEAN DEFAULT false,
    featured_order INTEGER DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
);

-- ============================================
-- BLOG COMMENTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS blog_comments (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    blog_id UUID NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,

    -- Commenter info (can be null if user deleted)
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    user_name TEXT,
    user_email TEXT,

    -- Comment content
    content TEXT NOT NULL,

    -- moderation
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'spam')),

    -- Parent comment for nested replies
    parent_id UUID REFERENCES blog_comments(id) ON DELETE CASCADE,

    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Ensure each comment belongs to a valid blog
    VALIDATE blog_comments_blog_id_fkey (blog_id) REFERENCES blogs(id)
);

-- ============================================
-- BLOG LIKES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS blog_likes (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    blog_id UUID NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

    -- Track session for anonymous likes
    session_id TEXT,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

    -- Prevent duplicate likes
    UNIQUE(blog_id, user_id),
    UNIQUE(blog_id, session_id)
);

-- ============================================
-- INDEXES
-- ============================================

-- Blogs indexes
CREATE INDEX IF NOT EXISTS idx_blogs_status ON blogs(status);
CREATE INDEX IF NOT EXISTS idx_blogs_category ON blogs(category);
CREATE INDEX IF NOT EXISTS idx_blogs_published_at ON blogs(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_blogs_is_featured ON blogs(is_featured, featured_order);
CREATE INDEX IF NOT EXISTS idx_blogs_slug ON blogs(slug);
CREATE INDEX IF NOT EXISTS idx_blogs_author_id ON blogs(author_id);
CREATE INDEX IF NOT EXISTS idx_blogs_tags ON blogs USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_blogs_created_at ON blogs(created_at DESC);

-- Full-text search
CREATE INDEX IF NOT EXISTS idx_blogs_search ON blogs USING GIN(
    to_tsvector('english',
        COALESCE(title, '') || ' ' ||
        COALESCE(excerpt, '') || ' ' ||
        COALESCE(content, '')
    )
);

-- Comments indexes
CREATE INDEX IF NOT EXISTS idx_blog_comments_blog_id ON blog_comments(blog_id);
CREATE INDEX IF NOT EXISTS idx_blog_comments_status ON blog_comments(status);
CREATE INDEX IF NOT EXISTS idx_blog_comments_created_at ON blog_comments(created_at DESC);

-- Likes indexes
CREATE INDEX IF NOT EXISTS idx_blog_likes_blog_id ON blog_likes(blog_id);
CREATE INDEX IF NOT EXISTS idx_blog_likes_user_id ON blog_likes(user_id);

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
DROP TRIGGER IF EXISTS update_blogs_updated_at ON blogs;
CREATE TRIGGER update_blogs_updated_at
    BEFORE UPDATE ON blogs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_blog_comments_updated_at ON blog_comments;
CREATE TRIGGER update_blog_comments_updated_at
    BEFORE UPDATE ON blog_comments
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Function to update blog comment count
CREATE OR REPLACE FUNCTION update_blog_comment_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.status = 'approved' THEN
        UPDATE blogs SET comment_count = comment_count + 1 WHERE id = NEW.blog_id;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.status != 'approved' AND NEW.status = 'approved' THEN
            UPDATE blogs SET comment_count = comment_count + 1 WHERE id = NEW.blog_id;
        ELSIF OLD.status = 'approved' AND NEW.status != 'approved' THEN
            UPDATE blogs SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = NEW.blog_id;
        END IF;
    ELSIF TG_OP = 'DELETE' AND OLD.status = 'approved' THEN
        UPDATE blogs SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = OLD.blog_id;
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ language 'plpgsql';

-- Trigger for comment count
DROP TRIGGER IF EXISTS update_blog_comment_count_trigger ON blog_comments;
CREATE TRIGGER update_blog_comment_count_trigger
    AFTER INSERT OR UPDATE OR DELETE ON blog_comments
    FOR EACH ROW
    EXECUTE FUNCTION update_blog_comment_count();

-- Function to update blog like count
CREATE OR REPLACE FUNCTION update_blog_like_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE blogs SET like_count = like_count + 1 WHERE id = NEW.blog_id;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE blogs SET like_count = GREATEST(like_count - 1, 0) WHERE id = OLD.blog_id;
    END IF;
    RETURN COALESCE(NEW, OLD);
END;
$$ language 'plpgsql';

-- Trigger for like count
DROP TRIGGER IF EXISTS update_blog_like_count_trigger ON blog_likes;
CREATE TRIGGER update_blog_like_count_trigger
    AFTER INSERT OR DELETE ON blog_likes
    FOR EACH ROW
    EXECUTE FUNCTION update_blog_like_count();

-- ============================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================

-- Enable RLS
ALTER TABLE blogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE blog_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE blog_likes ENABLE ROW LEVEL SECURITY;

-- Blogs policies
CREATE POLICY "Anyone can view published blogs"
    ON blogs FOR SELECT
    USING (status = 'published');

CREATE POLICY "Admins can view all blogs"
    ON blogs FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can insert blogs"
    ON blogs FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can update blogs"
    ON blogs FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

CREATE POLICY "Admins can delete blogs"
    ON blogs FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

-- Comments policies
CREATE POLICY "Anyone can view approved comments"
    ON blog_comments FOR SELECT
    USING (status = 'approved');

CREATE POLICY "Authenticated users can insert comments"
    ON blog_comments FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY "Users can update own comments"
    ON blog_comments FOR UPDATE
    USING (user_id = auth.uid());

CREATE POLICY "Admins can update all comments"
    ON blog_comments FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

-- Likes policies
CREATE POLICY "Anyone can view likes"
    ON blog_likes FOR SELECT
    USING (true);

CREATE POLICY "Authenticated users can insert likes"
    ON blog_likes FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL OR session_id IS NOT NULL);

CREATE POLICY "Users can delete own likes"
    ON blog_likes FOR DELETE
    USING (user_id = auth.uid() OR session_id IS NOT NULL);

-- ============================================
-- SAMPLE BLOG DATA
-- ============================================

INSERT INTO blogs (title, slug, excerpt, content, category, tags, status, published_at, is_featured) VALUES
(
    'Complete Guide to Visa-Free Travel for 2024',
    'complete-guide-visa-free-travel-2024',
    'Discover which countries you can visit without a visa in 2024. Our comprehensive guide covers all the requirements and tips for hassle-free travel.',
    '# Complete Guide to Visa-Free Travel for 2024

Traveling the world is a dream for many, but visa requirements can often complicate things. In this comprehensive guide, we''ll walk you through everything you need to know about visa-free travel in 2024.

## What is Visa-Free Travel?

Visa-free travel allows citizens of certain countries to enter other countries without obtaining a visa in advance. The duration of stay varies by destination and nationality.

## Top Visa-Free Destinations

### 1. Singapore
Singapore offers visa-free entry to citizens of over 160 countries for stays up to 30 days.

### 2. Japan
Japan has relaxed its visa policies, now allowing visa-free entry for 68 countries.

## Tips for Visa-Free Travel

1. **Check Requirements**: Always verify current requirements before traveling
2. **Have Return Tickets**: Many countries require proof of onward travel
3. **Show Sufficient Funds**: Have proof of financial means for your stay
4. **Travel Insurance**: Consider getting comprehensive coverage

Start planning your visa-free adventure today!',
    'travel',
    ARRAY['visa-free', 'travel-tips', '2024'],
    'published',
    '2024-01-01 10:00:00+00',
    true
),
(
    'How to Prepare Your Passport for OCR Scanning',
    'how-to-prepare-passport-ocr-scanning',
    'Learn the best practices for preparing your passport document for OCR scanning to ensure accurate data extraction and faster visa processing.',
    '# How to Prepare Your Passport for OCR Scanning

Optical Character Recognition (OCR) technology has revolutionized the visa application process. Here''s how to ensure your passport scans perfectly.

## Before Scanning

### Lighting Matters
- Use natural, diffused lighting
- Avoid direct sunlight or harsh shadows
- Ensure even illumination across the document

### Document Positioning
- Place passport on a flat, dark surface
- Ensure all corners are visible
- Keep the document completely flat

## Common Issues to Avoid

1. **Glare and Reflections**: Angle the document slightly to avoid flash reflection
2. **Blurry Images**: Hold steady or use a stand
3. **Cropped Edges**: Include the entire passport page
4. **Low Resolution**: Use at least 300 DPI for best results

## Testing Your Scan

Before submitting, check that:
- All text is clearly readable
- MRZ zone is visible and sharp
- No parts are in shadow
- Colors appear natural

Following these guidelines will help ensure accurate OCR extraction and faster processing of your visa application.',
    'technology',
    ARRAY['ocr', 'passport', 'visa-application', 'tips'],
    'published',
    '2024-01-05 14:30:00+00',
    true
),
(
    'Top 10 Countries for Digital Nomads in 2024',
    'top-10-countries-digital-nomads-2024',
    'Explore the best destinations that offer digital nomad visas, allowing you to work remotely while experiencing new cultures and adventures.',
    '# Top 10 Countries for Digital Nomads in 2024

The digital nomad lifestyle continues to grow in popularity, with more countries introducing specialized visa programs. Here are our top 10 picks for 2024.

## 1. Portugal
- **Digital Nomad Visa**: Available
- **Internet Speed**: Excellent
- **Cost of Living**: Moderate
- **Community**: Large expat community

## 2. Estonia
- **Digital Nomad Visa**: Available
- **Internet Speed**: Best in class
- **Cost of Living**: Affordable
- **Community**: Growing tech hub

## 3. Thailand
- **Digital Nomad Visa**: Available
- **Internet Speed**: Good in major cities
- **Cost of Living**: Very affordable
- **Community**: Well-established

## 4. Costa Rica
- **Digital Nomad Visa**: Available
- **Internet Speed**: Good
- **Cost of Living**: Affordable
- **Community**: Friendly locals

## 5. Georgia
- **Digital Nomad Visa**: Available
- **Internet Speed**: Good
- **Cost of Living**: Very affordable
- **Community**: Welcoming

## Making the Choice

Consider:
- Your budget
- Internet reliability
- Time zone compatibility
- Community fit
- Visa processing time

Research each destination thoroughly before making your move!',
    'lifestyle',
    ARRAY['digital-nomad', 'remote-work', 'travel'],
    'published',
    '2024-01-10 09:00:00+00',
    false
)
ON CONFLICT (slug) DO NOTHING;

-- ============================================
-- USEFUL QUERIES
-- ============================================

-- Search blogs
-- SELECT * FROM blogs
-- WHERE status = 'published'
-- AND to_tsvector('english', title || ' ' || excerpt || ' ' || content) @@ to_tsquery('english', 'visa')
-- ORDER BY published_at DESC;

-- Get featured blogs
-- SELECT * FROM blogs
-- WHERE status = 'published' AND is_featured = true
-- ORDER BY featured_order, published_at DESC;

-- Get blog statistics
-- SELECT
--     COUNT(*) FILTER (WHERE status = 'published') as total_published,
--     COUNT(*) FILTER (WHERE status = 'draft') as total_drafts,
--     SUM(view_count) as total_views,
--     SUM(like_count) as total_likes
-- FROM blogs;

-- Get recent comments
-- SELECT c.*, b.title as blog_title
-- FROM blog_comments c
-- JOIN blogs b ON c.blog_id = b.id
-- WHERE c.status = 'approved'
-- ORDER BY c.created_at DESC
-- LIMIT 10;
