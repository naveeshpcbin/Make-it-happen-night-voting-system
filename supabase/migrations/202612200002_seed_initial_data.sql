INSERT INTO public.event_settings (
  singleton_key,
  event_title,
  portal_title,
  portal_subtitle,
  description,
  voting_instructions,
  voting_status
)
VALUES (
  true,
  'My 2027 – Make It Happen Night',
  'My 2027 – Official Voting Portal',
  'Recognise creativity, clarity and the effort behind every presentation.',
  'Private star-based voting platform for My 2027 – Make It Happen Night.',
  'Enter your individual one-time access code, assign 3 Stars (1st preference), 2 Stars (2nd preference), and 1 Star (3rd preference) to three different participants, then review and confirm your submission.',
  'draft'
)
ON CONFLICT (singleton_key) DO NOTHING;

INSERT INTO public.participants (display_name, status, sort_order)
SELECT
  'PERSON ' || lpad(gs::text, 2, '0'),
  'active',
  gs
FROM generate_series(1, 19) AS gs
WHERE NOT EXISTS (SELECT 1 FROM public.participants);
