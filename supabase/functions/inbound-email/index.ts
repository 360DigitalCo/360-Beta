import { createClient } from 'jsr:@supabase/supabase-js@2';
import sanitizeHtml from 'npm:sanitize-html@2.13.0';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') ?? '';
const WEBHOOK_SECRET = Deno.env.get('RESEND_WEBHOOK_SECRET') ?? '';
const AUTH_VERDICTS = new Set(['pass','fail','gray','processing_failed','disabled','unknown']);

function normalizedVerdict(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const verdict = value.toLowerCase();
  return AUTH_VERDICTS.has(verdict) ? verdict : null;
}

function normalizeAuthentication(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  const auth = value as Record<string, unknown>;
  const result = {
    spf_status: normalizedVerdict(auth.spf),
    dkim_status: normalizedVerdict(auth.dkim),
    dmarc_status: normalizedVerdict(auth.dmarc),
  };
  return Object.values(result).some(Boolean) ? result : null;
}

const SANITIZE_OPTS = {
  allowedTags: [
    'html','head','body','title','meta','style','center',
    'p','br','b','strong','i','em','u','s','strike','span','div','a','img','picture','source','wbr',
    'ul','ol','li','dl','dt','dd','blockquote','h1','h2','h3','h4','h5','h6','hr',
    'table','caption','colgroup','col','thead','tbody','tfoot','tr','td','th','code','pre','font','sub','sup','small','big',
    'address','time','abbr','cite','q','del','ins','mark','kbd','samp','var','bdi','bdo','figure','figcaption',
    'section','article','header','footer','main','aside',
  ],
  allowedAttributes: {
    a: ['href','title','target','rel','referrerpolicy'],
    img: ['src','srcset','sizes','alt','width','height','style','align','border'],
    source: ['srcset','sizes','type','media'],
    meta: ['charset','name','content'],
    '*': ['style','class','id','align','valign','bgcolor','background','border','cellpadding','cellspacing','hspace','vspace','nowrap','scope','headers','rules','frame','summary','dir','lang','width','height','role'],
    font: ['color','size','face'],
    td: ['colspan','rowspan'],
    th: ['colspan','rowspan'],
  },
  allowedStyles: {
    '*': {
      color: [/^.*$/], 'background-color': [/^.*$/], background: [/^.*$/],
      'font-size': [/^.*$/], 'font-weight': [/^.*$/], 'font-style': [/^.*$/], 'font-family': [/^.*$/],
      'text-align': [/^.*$/], 'text-decoration': [/^.*$/], 'line-height': [/^.*$/],
      border: [/^.*$/], 'border-radius': [/^.*$/], padding: [/^.*$/], margin: [/^.*$/],
      'box-shadow': [/^.*$/], width: [/^.*$/], 'min-width': [/^.*$/], 'max-width': [/^.*$/], height: [/^.*$/], 'min-height': [/^.*$/], 'max-height': [/^.*$/],
      display: [/^.*$/], 'vertical-align': [/^.*$/], 'border-collapse': [/^.*$/], 'border-spacing': [/^.*$/], 'box-sizing': [/^.*$/],
      'background-image': [/^.*$/], 'background-position': [/^.*$/], 'background-repeat': [/^.*$/], 'background-size': [/^.*$/],
      'white-space': [/^.*$/], 'word-break': [/^.*$/], 'overflow-wrap': [/^.*$/], 'text-transform': [/^.*$/], 'letter-spacing': [/^.*$/],
      'text-indent': [/^.*$/], 'list-style': [/^.*$/], 'list-style-type': [/^.*$/], 'float': [/^.*$/], 'clear': [/^.*$/], opacity: [/^.*$/],
    },
  },
  allowedSchemes: ['http','https','mailto'],
  allowedSchemesByTag: { img: ['http','https','data','cid'], source: ['http','https','data','cid'] },
  allowProtocolRelative: false,
  disallowedTagsMode: 'discard' as const,
  allowVulnerableTags: true,
};
function clean(html: string | null | undefined): string | null {
  if (!html) return null;
  return sanitizeHtml(html, SANITIZE_OPTS);
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const body = await req.text();

  if (WEBHOOK_SECRET) {
    const svix_id = req.headers.get('svix-id') ?? '';
    const svix_timestamp = req.headers.get('svix-timestamp') ?? '';
    const svix_signature = req.headers.get('svix-signature') ?? '';
    if (!svix_id || !svix_timestamp || !svix_signature)
      return new Response('Missing webhook headers', { status: 400 });
    const signed_content = `${svix_id}.${svix_timestamp}.${body}`;
    const secret_bytes = Uint8Array.from(atob(WEBHOOK_SECRET.replace('whsec_', '')), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', secret_bytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signed_content));
    const computed = 'v1,' + btoa(String.fromCharCode(...new Uint8Array(sig)));
    if (!svix_signature.split(' ').includes(computed))
      return new Response('Invalid signature', { status: 401 });
  }

  let event: Record<string, unknown>;
  try { event = JSON.parse(body); }
  catch { return new Response('Invalid JSON', { status: 400 }); }

  if (event.type !== 'email.received') return new Response('ok', { status: 200 });

  const meta = event.data as Record<string, unknown>;
  const emailId = meta.email_id as string;
  const toField = meta.to as string | string[];
  const toAddr = (Array.isArray(toField) ? toField[0] : toField)?.toLowerCase().trim();

  const acceptedDomains = ['@360-search.com', '@mail.360-search.com'];
  if (!toAddr || !acceptedDomains.some(domain => toAddr.endsWith(domain)))
    return new Response('ok', { status: 200 });

  let bodyHtml: string | null = null;
  let bodyText: string | null = null;
  let attachments: unknown[] = [];
  let fromAddr = meta.from as string;
  let subject = (meta.subject as string) || '(no subject)';
  let authentication: ReturnType<typeof normalizeAuthentication> = null;

  if (emailId && RESEND_API_KEY) {
    try {
      const fullRes = await fetch(`https://api.resend.com/emails/receiving/${emailId}`, {
        headers: { 'Authorization': `Bearer ${RESEND_API_KEY}` },
      });
      if (fullRes.ok) {
        const full = await fullRes.json() as Record<string, unknown>;
        bodyHtml = (full.html as string) || null;
        bodyText = (full.text as string) || null;
        fromAddr = (full.from as string) || fromAddr;
        subject = (full.subject as string) || subject;
        authentication = normalizeAuthentication(full.authentication);
        if (Array.isArray(full.attachments)) {
          attachments = (full.attachments as Record<string, unknown>[]).map(a => ({
            filename: a.filename || a.name || 'attachment',
            content_type: a.content_type || a.contentType || 'application/octet-stream',
            size: a.size || 0,
            download_url: a.download_url || a.url || null,
            content_id: a.content_id || null,
          }));
        }
      } else {
        console.error('Resend fetch failed:', await fullRes.text());
      }
    } catch (e) {
      console.error('Error fetching full email from Resend:', e);
    }
  }

  const sb = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  const { data: savedMessage, error } = await sb.from('inbox').insert({
    owner_email: toAddr,
    direction: 'in',
    from_addr: fromAddr,
    to_addr: toAddr,
    subject,
    body_html: clean(bodyHtml),
    body_text: bodyText,
    attachments: attachments.length ? attachments : [],
    resend_id: emailId || null,
    read: false,
    status: 'sent',
  }).select('id,owner_email_hash').single();

  if (error) {
    console.error('DB insert error:', error);
    return new Response('DB error', { status: 500 });
  }

  if (authentication && savedMessage?.id && savedMessage?.owner_email_hash) {
    const { error: authError } = await sb.from('mail_authentication').insert({
      inbox_id: savedMessage.id,
      owner_email_hash: savedMessage.owner_email_hash,
      ...authentication,
    });
    if (authError) console.error('Could not save receiving-provider authentication verdicts:', authError.message);
  }

  return new Response('ok', { status: 200 });
});