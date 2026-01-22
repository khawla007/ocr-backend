import { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase-server'
import { requireAuth, requireRole } from '@/lib/middleware'
import { apiSuccess, errors } from '@/lib/api-response'
import { toApiError } from '@/lib/errors'
import { getRequestId, withRequestId } from '@/lib/request-id'

// Blog schema SQL - split into individual statements for execution
const blogSchemaSQL = `
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- BLOGS TABLE
CREATE TABLE IF NOT EXISTS blogs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    excerpt TEXT,
    content TEXT NOT NULL,
    featured_image TEXT,
    meta_title TEXT,
    meta_description TEXT,
    meta_keywords TEXT[],
    category TEXT NOT NULL DEFAULT 'general',
    tags TEXT[] DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    published_at TIMESTAMP WITH TIME ZONE,
    author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    view_count INTEGER DEFAULT 0,
    like_count INTEGER DEFAULT 0,
    comment_count INTEGER DEFAULT 0,
    is_featured BOOLEAN DEFAULT false,
    featured_order INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    deleted_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
);

-- BLOG COMMENTS TABLE
CREATE TABLE IF NOT EXISTS blog_comments (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    blog_id UUID NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    user_name TEXT,
    user_email TEXT,
    content TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'spam')),
    parent_id UUID REFERENCES blog_comments(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- BLOG LIKES TABLE
CREATE TABLE IF NOT EXISTS blog_likes (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    blog_id UUID NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    session_id TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(blog_id, user_id),
    UNIQUE(blog_id, session_id)
);
`

const blogIndexesSQL = `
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
`

const blogFunctionsSQL = `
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
`

const blogRLSSQL = `
-- Enable RLS
ALTER TABLE blogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE blog_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE blog_likes ENABLE ROW LEVEL SECURITY;

-- Blogs policies
DROP POLICY IF EXISTS "Anyone can view published blogs" ON blogs;
CREATE POLICY "Anyone can view published blogs"
    ON blogs FOR SELECT
    USING (status = 'published');

DROP POLICY IF EXISTS "Admins can view all blogs" ON blogs;
CREATE POLICY "Admins can view all blogs"
    ON blogs FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

DROP POLICY IF EXISTS "Admins can insert blogs" ON blogs;
CREATE POLICY "Admins can insert blogs"
    ON blogs FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

DROP POLICY IF EXISTS "Admins can update blogs" ON blogs;
CREATE POLICY "Admins can update blogs"
    ON blogs FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM user_roles
            WHERE user_id = auth.uid() AND role = 'admin'
        )
    );

-- Comments policies
DROP POLICY IF EXISTS "Anyone can view approved comments" ON blog_comments;
CREATE POLICY "Anyone can view approved comments"
    ON blog_comments FOR SELECT
    USING (status = 'approved');

DROP POLICY IF EXISTS "Authenticated users can insert comments" ON blog_comments;
CREATE POLICY "Authenticated users can insert comments"
    ON blog_comments FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Users can update own comments" ON blog_comments;
CREATE POLICY "Users can update own comments"
    ON blog_comments FOR UPDATE
    USING (user_id = auth.uid());

-- Likes policies
DROP POLICY IF EXISTS "Anyone can view likes" ON blog_likes;
CREATE POLICY "Anyone can view likes"
    ON blog_likes FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert likes" ON blog_likes;
CREATE POLICY "Authenticated users can insert likes"
    ON blog_likes FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL OR session_id IS NOT NULL);

DROP POLICY IF EXISTS "Users can delete own likes" ON blog_likes;
CREATE POLICY "Users can delete own likes"
    ON blog_likes FOR DELETE
    USING (user_id = auth.uid() OR session_id IS NOT NULL);
`

const sampleDataSQL = `
INSERT INTO blogs (title, slug, excerpt, content, category, tags, status, published_at, is_featured) VALUES
(
    'Complete Guide to Visa-Free Travel for 2024',
    'complete-guide-visa-free-travel-2024',
    'Discover which countries you can visit without a visa in 2024. Our comprehensive guide covers all the requirements and tips for hassle-free travel.',
    '<h1>Complete Guide to Visa-Free Travel for 2024</h1><p>Traveling the world is a dream for many, but visa requirements can often complicate things. In this comprehensive guide, we''ll walk you through everything you need to know about visa-free travel in 2024.</p><h2>What is Visa-Free Travel?</h2><p>Visa-free travel allows citizens of certain countries to enter other countries without obtaining a visa in advance. The duration of stay varies by destination and nationality.</p><h2>Top Visa-Free Destinations</h2><h3>1. Singapore</h3><p>Singapore offers visa-free entry to citizens of over 160 countries for stays up to 30 days.</p><h3>2. Japan</h3><p>Japan has relaxed its visa policies, now allowing visa-free entry for 68 countries.</p>',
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
    '<h1>How to Prepare Your Passport for OCR Scanning</h1><p>Optical Character Recognition (OCR) technology has revolutionized the visa application process. Here''s how to ensure your passport scans perfectly.</p><h2>Before Scanning</h2><h3>Lighting Matters</h3><ul><li>Use natural, diffused lighting</li><li>Avoid direct sunlight or harsh shadows</li><li>Ensure even illumination across the document</li></ul><h3>Document Positioning</h3><ul><li>Place passport on a flat, dark surface</li><li>Ensure all corners are visible</li><li>Keep the document completely flat</li></ul>',
    'technology',
    ARRAY['ocr', 'passport', 'visa-application', 'tips'],
    'published',
    '2024-01-05 14:30:00+00',
    true
)
ON CONFLICT (slug) DO NOTHING;
`

// POST /api/admin/setup-blog - One-time setup for blog system
export async function POST(request: NextRequest) {
  const requestId = getRequestId(request)

  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()

    // Execute schema SQL in stages
    const stages = [
      { name: 'Creating tables', sql: blogSchemaSQL },
      { name: 'Creating indexes', sql: blogIndexesSQL },
      { name: 'Creating functions and triggers', sql: blogFunctionsSQL },
      { name: 'Setting up RLS policies', sql: blogRLSSQL },
      { name: 'Inserting sample data', sql: sampleDataSQL },
    ]

    const results = []

    for (const stage of stages) {
      // Note: Supabase JS client doesn't support raw SQL execution directly
      // This is a placeholder for the setup process
      // In production, use Supabase SQL Editor or migrations
      results.push({ stage: stage.name, status: 'pending', note: 'Use Supabase Dashboard SQL Editor to run the schema' })
    }

    const response = apiSuccess(
      {
        message: 'Blog system setup instructions',
        instructions: 'To set up the blog system, please run the SQL in supabase-blog-schema.sql through your Supabase Dashboard SQL Editor.',
        results,
        schemaFile: '/backend/supabase-blog-schema.sql'
      },
      200,
      { request_id: requestId }
    )
    return withRequestId(request, response)

  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}

// GET /api/admin/setup-blog - Check if blog system is set up
export async function GET(request: NextRequest) {
  const requestId = getRequestId(request)

  try {
    const user = await requireAuth()
    await requireRole(user, ['admin'])

    const supabase = createAdminClient()

    // Check if blogs table exists
    const { data, error } = await supabase
      .from('blogs')
      .select('id')
      .limit(1)

    const isSetup = !error

    const response = apiSuccess(
      {
        isSetup,
        message: isSetup ? 'Blog system is set up and ready' : 'Blog system needs to be set up',
        instructions: isSetup
          ? 'You can start creating blog posts'
          : 'Please run the SQL in supabase-blog-schema.sql through your Supabase Dashboard SQL Editor.',
      },
      200,
      { request_id: requestId }
    )
    return withRequestId(request, response)

  } catch (error) {
    const apiError = toApiError(error)
    const response = errors.server(apiError.message, { request_id: requestId })
    return withRequestId(request, response)
  }
}
