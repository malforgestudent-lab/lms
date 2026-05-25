
-- 1. Add is_approved flag to profiles (default FALSE so new users wait)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_approved BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_by UUID;

-- Mark existing users as approved so they aren't locked out retroactively
UPDATE public.profiles SET is_approved = true, approved_at = now() WHERE is_approved = false;

-- Admins should always be auto-approved on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, is_approved)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'full_name', false);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');

  RETURN NEW;
END;
$$;

-- 2. Attach the trigger (this is what was missing!)
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Backfill any existing auth.users that have no profile
INSERT INTO public.profiles (user_id, full_name, is_approved, approved_at)
SELECT u.id, u.raw_user_meta_data->>'full_name', true, now()
FROM auth.users u
LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.id IS NULL;

INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'user'
FROM auth.users u
LEFT JOIN public.user_roles r ON r.user_id = u.id
WHERE r.id IS NULL;

-- 4. Helper function so the client can check approval status without RLS games
CREATE OR REPLACE FUNCTION public.is_user_approved(_user_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_approved FROM public.profiles WHERE user_id = _user_id),
    false
  ) OR public.has_role(_user_id, 'admin')
$$;

-- 5. Realtime so admin sees new signups instantly
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
