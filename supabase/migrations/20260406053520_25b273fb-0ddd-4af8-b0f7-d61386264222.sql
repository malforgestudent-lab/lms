-- Fix: restrict contact form insert to authenticated or add input validation at DB level
-- The WITH CHECK (true) on contact_submissions INSERT is intentional for public contact forms
-- but let's add length constraints for security
ALTER TABLE public.contact_submissions
  ADD CONSTRAINT contact_name_length CHECK (char_length(name) BETWEEN 1 AND 200),
  ADD CONSTRAINT contact_email_length CHECK (char_length(email) BETWEEN 3 AND 320),
  ADD CONSTRAINT contact_message_length CHECK (char_length(message) BETWEEN 1 AND 5000);
