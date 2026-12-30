-- Cc and Bcc lists, encrypted like the other address columns.
-- bcc_addr is only ever written to the sender's own row.

ALTER TABLE public.inbox
    ADD COLUMN IF NOT EXISTS cc_addr text,
    ADD COLUMN IF NOT EXISTS bcc_addr text;

CREATE OR REPLACE FUNCTION mail_internal._inbox_encrypt_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'mail_internal', 'extensions'
AS $function$
begin
  new.owner_email_hash := mail_internal._mail_hash(new.owner_email);
  new.owner_email := mail_internal._mail_encrypt(new.owner_email);
  new.from_addr   := mail_internal._mail_encrypt(new.from_addr);
  new.to_addr     := mail_internal._mail_encrypt(new.to_addr);
  new.cc_addr     := mail_internal._mail_encrypt(new.cc_addr);
  new.bcc_addr    := mail_internal._mail_encrypt(new.bcc_addr);
  new.subject     := mail_internal._mail_encrypt(new.subject);
  new.body_html   := mail_internal._mail_encrypt(new.body_html);
  new.body_text   := mail_internal._mail_encrypt(new.body_text);
  return new;
end;
$function$;

CREATE OR REPLACE VIEW public.inbox_readable
WITH (security_invoker = true)
AS
SELECT
    i.id,
    mail_internal._mail_decrypt(i.owner_email) AS owner_email,
    i.direction,
    mail_internal._mail_decrypt(i.from_addr) AS from_addr,
    mail_internal._mail_decrypt(i.to_addr) AS to_addr,
    mail_internal._mail_decrypt(i.subject) AS subject,
    mail_internal._mail_decrypt(i.body_html) AS body_html,
    mail_internal._mail_decrypt(i.body_text) AS body_text,
    i.resend_id,
    i.read,
    i.starred,
    i.received_at,
    i.attachments,
    i.status,
    i.scheduled_at,
    i.expires_at,
    i.self_destruct,
    a.spf_status,
    a.dkim_status,
    a.dmarc_status,
    i.sender_user_id,
    i.client_request_id,
    i.message_id,
    i.in_reply_to,
    i.references_header,
    i.thread_key,
    mail_internal._mail_decrypt(i.cc_addr) AS cc_addr,
    mail_internal._mail_decrypt(i.bcc_addr) AS bcc_addr
FROM public.inbox AS i
LEFT JOIN public.mail_authentication AS a
    ON a.inbox_id = i.id
   AND a.owner_email_hash = i.owner_email_hash;
