
ALTER TABLE public.profiles DISABLE TRIGGER USER;
UPDATE public.profiles SET is_approved = true, approved_at = now() WHERE user_id = 'b367672c-3883-4649-888b-4ef9ed7d4926';
ALTER TABLE public.profiles ENABLE TRIGGER USER;
