# Admin User Setup Instructions

## Option 1: Run SQL directly in Supabase (Recommended)

1. Go to your Supabase Dashboard: https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt
2. Click on "SQL Editor" in the left sidebar
3. Click "New Query"
4. Paste and run the following SQL:

```sql
-- First, check if user_roles table exists, if not create it
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'vendor', 'applicant')),
  permissions JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Users can view their own role" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can insert roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can update roles" ON public.user_roles;

-- Create policies
CREATE POLICY "Users can view their own role" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all roles" ON public.user_roles
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Admins can insert roles" ON public.user_roles
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Admins can update roles" ON public.user_roles
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Create admin user using Supabase Auth Admin API
-- NOTE: This requires the service_role key which you can only use via API
-- Instead, we'll create the user through the Supabase Dashboard UI:
-- 1. Go to Authentication > Users
-- 2. Click "Add user" > "Create new user"
-- 3. Email: khawla@fanaticcoders.com
-- 4. Password: Khawla@123#
-- 5. Check "Auto Confirm User"
-- 6. Click "Create user"

-- After creating the user through the UI, get their user_id and run:
-- REPLACE 'YOUR_USER_ID_HERE' with the actual user ID from the users table

DO $$
DECLARE
  v_user_id UUID;
BEGIN
  -- Try to find the user by email
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'khawla@fanaticcoders.com'
  LIMIT 1;

  IF v_user_id IS NOT NULL THEN
    -- Insert or update the user role
    INSERT INTO public.user_roles (user_id, role, permissions)
    VALUES (v_user_id, 'admin', '{}'::jsonb)
    ON CONFLICT (user_id) DO UPDATE
    SET role = 'admin',
        permissions = '{}'::jsonb,
        updated_at = NOW();

    RAISE NOTICE 'Admin user created/updated successfully with user_id: %', v_user_id;
  ELSE
    RAISE EXCEPTION 'User not found. Please create the user first through Supabase Dashboard > Authentication > Users';
  END IF;
END $$;

-- Verify the admin user was created
SELECT
  u.id,
  u.email,
  ur.role,
  ur.created_at
FROM auth.users u
LEFT JOIN public.user_roles ur ON ur.user_id = u.id
WHERE u.email = 'khawla@fanaticcoders.com';
```

## Option 2: Use the Node.js Script

1. First, update your `.env.local` file with the correct SUPABASE_SERVICE_ROLE_KEY:
   - Go to: https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/settings/api
   - Copy the `service_role` (secret) key
   - Update `/backend/.env.local`:
     ```
     SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...your-actual-key
     ```

2. Install tsx if not already installed:
   ```bash
   npm install -D tsx
   ```

3. Run the script:
   ```bash
   npx tsx create-admin-user.ts
   ```

## Option 3: Manual Supabase Dashboard Setup (Easiest)

1. **Create the user:**
   - Go to: https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/auth/users
   - Click "Add user" > "Create new user"
   - Email: `khawla@fanaticcoders.com`
   - Password: `Khawla@123#`
   - Check "Auto Confirm User"
   - Click "Create user"

2. **Copy the user ID:**
   - After creating, click on the user to see their details
   - Copy the User ID (UUID)

3. **Add admin role:**
   - Go to: https://supabase.com/dashboard/project/erofalybqrfetbxpmqwt/sql
   - Run:
   ```sql
   INSERT INTO public.user_roles (user_id, role, permissions)
   VALUES ('PASTE_USER_ID_HERE', 'admin', '{}'::jsonb)
   ON CONFLICT (user_id) DO UPDATE
   SET role = 'admin',
       permissions = '{}'::jsonb,
       updated_at = NOW();
   ```

## Verification

After setting up the admin user:

1. Go to: http://localhost:3001/login
2. Login with: `khawla@fanaticcoders.com` / `Khawla@123#`
3. You should be redirected to the dashboard

## Troubleshooting

**"Unauthorized" error:**
- Make sure the user_roles table has the entry for your user
- Check that the role is exactly 'admin' (lowercase)

**"User not found" error:**
- Make sure you created the user in Supabase Auth first
- Verify the email matches exactly

**RLS Policy issues:**
- Run the SQL script above which includes proper RLS policies
- Make sure you ran the entire schema.sql file first

## Current Status

- ✅ Backend server: http://localhost:3001
- ✅ Frontend server: http://localhost:3000
- ✅ Dashboard: http://localhost:3001/dashboard
- ✅ Login: http://localhost:3001/login

All API endpoints are admin-only now.
