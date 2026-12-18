import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Download, FilePlus2, FileText, Loader2, Plus, Save, Settings2, Trash2, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';

type LineItem = { description: string; quantity: number; unit_price: number; billing_type: string };
type Issuer = { legalName: string; email: string; phone: string; address: string; website: string; registrationNumber: string; kraPin: string; signatoryName: string; signatoryTitle: string; signatureDataUrl: string; stampDataUrl: string; defaultPaymentTerms: string; defaultTerms: string; validityDays: number };
type Quote = { id: string; quote_number: string; client_name: string | null; client_contact_name: string | null; client_email: string | null; client_phone: string | null; title: string; description: string | null; project_timeline: string | null; payment_terms: string | null; terms_and_conditions: string | null; subtotal: number; discount_amount: number; total_amount: number; currency: string; status: string; valid_until: string | null; created_at: string; issuer_snapshot: Record<string, unknown> };
const PROFILE_KEY = 'quotation_company_profile';
const emptyIssuer: Issuer = { legalName: '', email: '', phone: '', address: '', website: 'https://avelixa.co.ke', registrationNumber: '', kraPin: '', signatoryName: '', signatoryTitle: '', signatureDataUrl: '', stampDataUrl: '', defaultPaymentTerms: '', defaultTerms: '', validityDays: 14 };
const emptyItem = (): LineItem => ({ description: '', quantity: 1, unit_price: 0, billing_type: 'one_time' });
const money = (n: number | string | null | undefined) => 'KSh ' + Number(n || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 });
const dateLabel = (s?: string | null) => s ? new Date(s).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase() : '—';
const wordsUnderThousand = (n: number): string => {
  const ones = ['ZERO','ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT','NINE','TEN','ELEVEN','TWELVE','THIRTEEN','FOURTEEN','FIFTEEN','SIXTEEN','SEVENTEEN','EIGHTEEN','NINETEEN'];
  const tens = ['','','TWENTY','THIRTY','FORTY','FIFTY','SIXTY','SEVENTY','EIGHTY','NINETY'];
  if (n < 20) return ones[n];
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
  return ones[Math.floor(n / 100)] + ' HUNDRED' + (n % 100 ? ' ' + wordsUnderThousand(n % 100) : '');
};
const amountInWords = (value: number) => {
  let n = Math.round(value);
  if (!n) return 'ZERO KENYA SHILLINGS ONLY';
  const parts: string[] = [];
  for (const [size, name] of [[1000000000,'BILLION'],[1000000,'MILLION'],[1000,'THOUSAND'],[1,'']] as [number,string][]) {
    const chunk = Math.floor(n / size);
    if (chunk) { parts.push(wordsUnderThousand(chunk) + (name ? ' ' + name : '')); n %= size; }
  }
  return parts.join(' ') + ' KENYA SHILLINGS ONLY';
};
const field = 'w-full rounded-xl border border-white/10 bg-ink-950/70 px-3.5 py-3 text-sm text-white outline-none focus:border-accent-500/60 placeholder:text-gray-600';
const label = 'mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-400';

export default function Quotations() {
  const { user } = useAuth();
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [issuer, setIssuer] = useState<Issuer>(emptyIssuer);
  const [items, setItems] = useState<LineItem[]>([emptyItem()]);
  const [clientName, setClientName] = useState('');
  const [clientContact, setClientContact] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [projectTitle, setProjectTitle] = useState('Website Design & Development');
  const [scope, setScope] = useState('');
  const [timeline, setTimeline] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('');
  const [terms, setTerms] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [discount, setDiscount] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [activeQuote, setActiveQuote] = useState<(Quote & { quote_items: LineItem[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const subtotal = useMemo(() => items.reduce((s, x) => s + Math.max(0, Number(x.quantity) || 0) * Math.max(0, Number(x.unit_price) || 0), 0), [items]);
  const total = Math.max(0, subtotal - Math.max(0, Number(discount) || 0));

  const loadQuotes = useCallback(async () => {
    const { data, error: e } = await supabase.from('quotes').select('id,quote_number,client_name,client_contact_name,client_email,client_phone,title,description,project_timeline,payment_terms,terms_and_conditions,subtotal,discount_amount,total_amount,currency,status,valid_until,created_at,issuer_snapshot').order('created_at', { ascending: false });
    if (e) throw e;
    setQuotes((data || []) as Quote[]);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [p, c, q] = await Promise.all([
          supabase.from('settings').select('value').eq('key', PROFILE_KEY).maybeSingle(),
          supabase.from('settings').select('value').eq('key', 'site_contact_links').maybeSingle(),
          supabase.from('quotes').select('id,quote_number,client_name,client_contact_name,client_email,client_phone,title,description,project_timeline,payment_terms,terms_and_conditions,subtotal,discount_amount,total_amount,currency,status,valid_until,created_at,issuer_snapshot').order('created_at', { ascending: false }),
        ]);
        if (p.error || c.error || q.error) throw p.error || c.error || q.error;
        if (!alive) return;
        const contacts = (c.data?.value || {}) as { email?: string; whatsapp_number?: string };
        setIssuer({ ...emptyIssuer, email: contacts.email || '', phone: contacts.whatsapp_number || '', ...((p.data?.value || {}) as Partial<Issuer>) });
        setQuotes((q.data || []) as Quote[]);
      } catch (e) {
        console.error(e);
        if (alive) setError('We could not load quotations. Refresh and try again.');
      } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!showForm) return;
    setPaymentTerms(issuer.defaultPaymentTerms);
    setTerms(issuer.defaultTerms);
    const d = new Date(); d.setDate(d.getDate() + Math.max(1, issuer.validityDays || 14));
    setValidUntil(d.toISOString().slice(0, 10));
  }, [showForm, issuer.defaultPaymentTerms, issuer.defaultTerms, issuer.validityDays]);

  const saveProfile = async () => {
    setSavingProfile(true); setError(''); setMessage('');
    try {
      const { error: e } = await supabase.from('settings').upsert({ key: PROFILE_KEY, value: issuer, updated_by: user?.id || null, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (e) throw e;
      setMessage('Permanent Avelixa quotation details saved.');
      setShowProfile(false);
    } catch (e) { console.error(e); setError('Could not save the permanent company details.'); }
    finally { setSavingProfile(false); }
  };

  const openQuote = async (id: string) => {
    setError('');
    const { data, error: e } = await supabase.from('quotes').select('id,quote_number,client_name,client_contact_name,client_email,client_phone,title,description,project_timeline,payment_terms,terms_and_conditions,subtotal,discount_amount,total_amount,currency,status,valid_until,created_at,issuer_snapshot').eq('id', id).single();
    if (e || !data) { setError('Unable to open this quotation.'); return; }
    const { data: rows, error: ie } = await supabase.from('quote_items').select('description,quantity,unit_price,line_total,billing_type').eq('quote_id', id).order('sort_order');
    if (ie) { setError('Unable to load quotation items.'); return; }
    setActiveQuote({ ...(data as Quote), quote_items: (rows || []) as LineItem[] });
  };

  const createQuote = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      const valid = items.filter(x => x.description.trim() && Number(x.quantity) > 0 && Number(x.unit_price) >= 0);
      if (!clientName.trim() || !projectTitle.trim() || !valid.length) throw new Error('Enter a client name, project title and at least one priced item.');
      const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase();
      const number = 'AVL-QT-' + day + '-' + suffix;
      const issuerSnapshot = { ...issuer, brandName: 'Avelixa', logoPath: '/logo.avif', website: issuer.website || 'https://avelixa.co.ke' };
      const { data: quote, error: qe } = await supabase.from('quotes').insert({
        quote_number: number, title: projectTitle.trim(), description: scope.trim() || null,
        client_name: clientName.trim(), client_contact_name: clientContact.trim() || null, client_email: clientEmail.trim() || null, client_phone: clientPhone.trim() || null,
        project_timeline: timeline.trim() || null, payment_terms: paymentTerms.trim() || null, terms_and_conditions: terms.trim() || null,
        subtotal, discount_amount: Math.max(0, Number(discount) || 0), total_amount: total, currency: 'KES',
        status: 'draft', valid_until: validUntil || null, created_by: user?.id || null, issuer_snapshot: issuerSnapshot,
      }).select('id').single();
      if (qe || !quote) throw qe || new Error('Quotation could not be saved.');
      const { error: ie } = await supabase.from('quote_items').insert(valid.map((x, i) => ({
        quote_id: quote.id, description: x.description.trim(), quantity: Number(x.quantity), unit_price: Number(x.unit_price),
        line_total: Number(x.quantity) * Number(x.unit_price), billing_type: x.billing_type, sort_order: i,
      })));
      if (ie) { await supabase.from('quotes').delete().eq('id', quote.id); throw ie; }
      await loadQuotes();
      setShowForm(false); setClientName(''); setClientContact(''); setClientEmail(''); setClientPhone('');
      setProjectTitle('Website Design & Development'); setScope(''); setTimeline(''); setDiscount(0); setItems([emptyItem()]);
      setMessage('Quotation ' + number + ' saved as a draft.');
      await openQuote(quote.id);
    } catch (e) { console.error(e); setError(e instanceof Error ? e.message : 'Could not create quotation.'); }
    finally { setSaving(false); }
  };

  const changeStatus = async (status: 'sent' | 'accepted' | 'rejected') => {
    if (!activeQuote) return;
    const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
    if (status === 'accepted') patch.accepted_at = new Date().toISOString();
    if (status === 'rejected') patch.rejected_at = new Date().toISOString();
    const { error: e } = await supabase.from('quotes').update(patch).eq('id', activeQuote.id);
    if (e) { setError('Could not update quotation status.'); return; }
    setActiveQuote({ ...activeQuote, status }); await loadQuotes();
  };

  const uploadStamp = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 1024 * 1024) { setError('Choose a stamp image no larger than 1 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => setIssuer(x => ({ ...x, stampDataUrl: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const uploadSignature = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 1024 * 1024) { setError('Choose an image file no larger than 1 MB.'); return; }
    const reader = new FileReader();
    reader.onload = () => setIssuer(x => ({ ...x, signatureDataUrl: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  if (loading) return <div className="flex min-h-[45vh] items-center justify-center text-accent-400"><Loader2 className="mr-3 h-6 w-6 animate-spin" /> Loading quotation workspace…</div>;
  const issuerForPrint = (activeQuote?.issuer_snapshot || {}) as Partial<Issuer> & { brandName?: string };
  const lineItems = activeQuote?.quote_items || [];
  const profileReady = Boolean(issuer.signatoryName.trim() && issuer.email.trim() && issuer.phone.trim());

  return <div className="space-y-7">

    <style>{`
@page{size:A4 portrait;margin:0}
.avelixa-quotation-sheet{background:#fff}
.quotation-frame{width:210mm;max-width:100%;min-height:297mm;margin:0 auto;background:#fff;color:#111827;font-family:Arial,Helvetica,sans-serif;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 12px 36px rgba(15,23,42,.12)}
.quotation-company-head{min-height:55mm;padding:10mm 12mm 8mm;display:grid;grid-template-columns:1.15fr .85fr;align-items:center;gap:8mm;background:#071329;color:#fff;border-bottom:2mm solid #0877ed}
.quotation-brand{display:flex;align-items:center;gap:4mm;min-width:0}.quotation-logo{width:29mm;height:25mm;object-fit:contain;flex-shrink:0}.quotation-brand-copy{min-width:0}
.quotation-company-name{color:#fff;font-size:30pt;font-weight:500;line-height:1;letter-spacing:-.04em}.quotation-company-subtitle{color:#c5d1e2;font-size:11pt;margin-top:7mm;white-space:nowrap}
.quotation-head-right{text-align:right;display:flex;flex-direction:column;align-items:flex-end;gap:1.5mm;color:#c4cede;font-size:11pt;line-height:1.35}.quotation-head-right strong{color:#fff;font-size:25pt;line-height:1.15;margin-bottom:2mm}
.quotation-title-bar,.quotation-company-contact{display:none}
.quotation-meta-grid{display:grid;grid-template-columns:1.55fr 1fr;gap:6mm;margin:8mm 10mm 7mm;align-items:stretch}
.quotation-client-box,.quotation-number-box{border:1px solid #8c9aa8;background:#fff;min-height:30mm}
.quotation-client-box:before,.quotation-number-box:before{display:block;padding:4mm 5mm 1mm;color:#1671c7;font-size:11pt;font-weight:800;letter-spacing:.035em}
.quotation-client-box:before{content:"QUOTATION TO"}.quotation-number-box:before{content:"DETAILS"}
.quotation-client-box>div,.quotation-number-box>div{display:grid;grid-template-columns:18mm minmax(0,1fr);align-items:center;min-height:10mm;padding:0 5mm}.quotation-number-box>div{grid-template-columns:16mm minmax(0,1fr)}
.quotation-client-box b,.quotation-number-box b{color:#111827;font-size:11pt;font-weight:400}
.quotation-client-box span,.quotation-number-box span{display:block;color:#111827;font-size:11pt;font-weight:500;min-width:0;overflow-wrap:anywhere;border-bottom:1px solid #8b969e;min-height:7mm;padding:0 1mm 1mm}
.quotation-items-table{width:calc(100% - 20mm);margin:0 10mm;border-collapse:collapse;table-layout:fixed;flex:1}
.quotation-items-table th,.quotation-items-table td{border:1px solid #8997a2;padding:4mm 3mm;font-size:11pt}
.quotation-items-table th{height:12mm;text-align:left;color:#fff;background:#071329;font-size:11pt;font-weight:800}
.quotation-items-table th:nth-child(1),.quotation-items-table th:nth-child(2){text-align:center}
.quotation-items-table td{height:14mm;color:#4b5563;background:#fff;font-size:12pt}
.quotation-items-table tbody tr:nth-child(even) td{background:#fff}
.quotation-items-table .text-right{text-align:right;font-variant-numeric:tabular-nums}.quotation-items-table .text-center{text-align:center}
.quotation-empty-row td{height:14mm;background:#fff!important}
.quotation-items-table tfoot td{height:15mm;font-weight:800;color:#111827;background:#fff}
.quotation-amount-words{font-size:8pt!important;font-style:italic;font-weight:500!important;color:#68727c!important}
.quotation-grand-label{text-align:center;white-space:nowrap;color:#111827!important;background:#fff!important;font-size:11pt!important}
.quotation-grand-total{white-space:nowrap;color:#111827!important;font-size:12pt!important}
.quotation-scope{margin:5mm 10mm 0;padding:4mm;border:1px solid #8997a2;color:#334155;font-size:9pt}
.quotation-bottom{display:grid;grid-template-columns:1fr 1fr;gap:6mm;margin:8mm 10mm 0;align-items:stretch;min-height:54mm}
.quotation-terms,.quotation-signature{border:1px solid #8997a2;padding:5mm;background:#fff;color:#111827;min-height:54mm}
.quotation-terms{font-size:11pt;line-height:1.75;white-space:pre-wrap}
.quotation-terms>b,.quotation-signature .quotation-authorised{display:block;color:#111827;font-size:13pt;font-weight:800;letter-spacing:0;text-transform:none;margin:0 0 2mm;padding:0;border:0}
.quotation-signature{position:relative;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;text-align:left;font-size:11pt;padding-top:5mm}
.quotation-signature-image{max-height:22mm;max-width:38mm;object-fit:contain;margin-top:5mm}
.quotation-signature-line{width:45mm;border-bottom:1px dashed #64748b;margin:1mm 0 2mm}
.quotation-signature b{font-size:11pt;font-weight:500}.quotation-signature span{font-size:10pt;color:#6b7280;margin-top:1mm}
.quotation-stamp{position:absolute;right:4mm;bottom:3mm;width:34mm;height:34mm;object-fit:contain}
.quotation-footer{margin-top:auto;min-height:12mm;padding:3mm 8mm;background:#071329;color:#e2e8f0;text-align:center;font-size:12pt;display:flex;align-items:center;justify-content:center}
@media print{html,body{margin:0!important;padding:0!important;background:#fff!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}body *{visibility:hidden!important}#avelixa-quote-print,#avelixa-quote-print *{visibility:visible!important}#avelixa-quote-print{position:absolute!important;left:0!important;top:0!important;width:210mm!important;max-width:none!important;margin:0!important;padding:0!important;box-shadow:none!important}.quotation-frame{width:210mm;min-height:297mm;max-width:none;box-shadow:none;break-inside:avoid}.no-print{display:none!important}}
@media screen and (max-width:700px){.quotation-frame{width:100%;min-height:0}.quotation-company-head{padding:6mm;gap:4mm}.quotation-logo{width:17mm;height:17mm}.quotation-company-name{font-size:19pt}.quotation-company-subtitle{font-size:7pt;margin-top:3mm}.quotation-head-right{font-size:7pt}.quotation-head-right strong{font-size:16pt}.quotation-meta-grid{gap:3mm;margin:5mm}.quotation-client-box,.quotation-number-box{min-height:25mm}.quotation-client-box:before,.quotation-number-box:before{font-size:8pt;padding:2mm 3mm 0}.quotation-client-box>div,.quotation-number-box>div{grid-template-columns:12mm minmax(0,1fr);padding:0 3mm;min-height:8mm}.quotation-number-box>div{grid-template-columns:13mm minmax(0,1fr)}.quotation-client-box b,.quotation-number-box b,.quotation-client-box span,.quotation-number-box span{font-size:7pt}.quotation-items-table{width:calc(100% - 10mm);margin:0 5mm}.quotation-items-table th,.quotation-items-table td{font-size:7pt;padding:2mm 1mm}.quotation-items-table th{height:9mm}.quotation-items-table td,.quotation-empty-row td{height:10mm}.quotation-bottom{gap:3mm;margin:5mm;min-height:42mm}.quotation-terms,.quotation-signature{padding:3mm;min-height:42mm;font-size:7pt}.quotation-terms>b,.quotation-signature .quotation-authorised{font-size:9pt}.quotation-signature b,.quotation-signature span{font-size:7pt}.quotation-stamp{width:23mm;height:23mm}.quotation-footer{font-size:8pt;min-height:10mm}}
    `}</style>
    <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><div className="text-xs font-bold uppercase tracking-[0.22em] text-accent-400">Owner & Admin workspace</div><h1 className="mt-2 text-3xl font-light text-white">Quotation Management</h1><p className="mt-2 max-w-2xl text-sm text-gray-400">Create consistent, branded client quotations. Avelixa’s logo and company details stay consistent while each project’s scope and pricing can change.</p></div>
      <div className="flex flex-wrap gap-2"><button onClick={() => setShowProfile(x => !x)} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm text-gray-200"><Settings2 className="h-4 w-4" /> Company profile</button><button onClick={() => { setShowForm(x => !x); setActiveQuote(null); }} className="inline-flex items-center gap-2 rounded-xl bg-accent-600 px-4 py-3 text-sm font-semibold text-white"><FilePlus2 className="h-4 w-4" /> New quotation</button></div>
    </div>
    {message && <div className="no-print rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{message}</div>}
    {error && <div className="no-print rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}

    {showProfile && <section className="no-print rounded-2xl border border-accent-500/20 bg-white/[0.03] p-5 md:p-7">
      <h2 className="text-xl font-medium text-white">Permanent quotation details</h2><p className="mb-5 mt-1 text-sm text-gray-400">Set these once. Each new quotation saves a snapshot so past documents never change.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {([['legalName','Registered business name'],['email','Business email'],['phone','Business phone / WhatsApp'],['website','Website'],['address','Business address'],['registrationNumber','Business registration number'],['kraPin','KRA PIN'],['signatoryName','Authorised signatory full name'],['signatoryTitle','Signatory position / title']] as [keyof Issuer,string][]).map(([key,title]) => <label key={key}><span className={label}>{title}</span><input className={field} value={issuer[key] as string} onChange={e => setIssuer(x => ({ ...x, [key]: e.target.value }))} placeholder={title} /></label>)}
        <label className="md:col-span-2"><span className={label}>Signature image (optional, PNG/JPG up to 1 MB)</span><input type="file" accept="image/*" onChange={e => uploadSignature(e.target.files?.[0])} className="w-full rounded-xl border border-white/10 bg-ink-950/70 p-3 text-sm text-gray-300" />{issuer.signatureDataUrl && <div className="mt-2 flex items-center gap-3"><img src={issuer.signatureDataUrl} alt="Saved signature" className="h-14 max-w-48 rounded bg-white p-2 object-contain" /><button onClick={() => setIssuer(x => ({ ...x, signatureDataUrl: '' }))} className="text-xs text-red-300">Remove</button></div>}</label>
        <label className="md:col-span-2"><span className={label}>Company stamp / seal (optional, PNG/JPG up to 1 MB)</span><input type="file" accept="image/*" onChange={e => uploadStamp(e.target.files?.[0])} className="w-full rounded-xl border border-white/10 bg-ink-950/70 p-3 text-sm text-gray-300" />{issuer.stampDataUrl && <div className="mt-2 flex items-center gap-3"><img src={issuer.stampDataUrl} alt="Saved company stamp" className="h-16 w-16 rounded bg-white p-1 object-contain" /><button type="button" onClick={() => setIssuer(x => ({ ...x, stampDataUrl: '' }))} className="text-xs text-red-300">Remove stamp</button></div>}</label>
        <label className="md:col-span-2"><span className={label}>Default payment terms</span><textarea rows={2} className={field} value={issuer.defaultPaymentTerms} onChange={e => setIssuer(x => ({ ...x, defaultPaymentTerms: e.target.value }))} placeholder="Your standard deposit and balance arrangement." /></label>
        <label className="md:col-span-2"><span className={label}>Standard terms and conditions</span><textarea rows={4} className={field} value={issuer.defaultTerms} onChange={e => setIssuer(x => ({ ...x, defaultTerms: e.target.value }))} placeholder="Terms to appear on every quotation." /></label>
        <label><span className={label}>Default validity (days)</span><input type="number" min="1" max="90" className={field} value={issuer.validityDays} onChange={e => setIssuer(x => ({ ...x, validityDays: Math.max(1, Number(e.target.value) || 14) }))} /></label>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-gray-500">The logo is fixed to Avelixa’s existing /logo.avif asset.</p><button disabled={savingProfile} onClick={() => void saveProfile()} className="inline-flex items-center gap-2 rounded-xl bg-accent-600 px-5 py-3 text-sm font-semibold text-white">{savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save permanent details</button></div>
    </section>}

    {showForm && <form onSubmit={createQuote} className="no-print space-y-6 rounded-2xl border border-accent-500/20 bg-white/[0.03] p-5 md:p-7">
      <div className="flex items-start justify-between"><div><h2 className="text-xl font-medium text-white">Prepare a quotation</h2><p className="mt-1 text-sm text-gray-400">Only client and project details change each time.</p></div><button type="button" onClick={() => setShowForm(false)} className="rounded-lg p-2 text-gray-400"><X className="h-5 w-5" /></button></div>
      <div className="grid gap-4 md:grid-cols-2">
        <label><span className={label}>Client / business name *</span><input required className={field} value={clientName} onChange={e => setClientName(e.target.value)} /></label>
        <label><span className={label}>Contact person</span><input className={field} value={clientContact} onChange={e => setClientContact(e.target.value)} /></label>
        <label><span className={label}>Client email</span><input type="email" className={field} value={clientEmail} onChange={e => setClientEmail(e.target.value)} /></label>
        <label><span className={label}>Client phone</span><input className={field} value={clientPhone} onChange={e => setClientPhone(e.target.value)} /></label>
        <label className="md:col-span-2"><span className={label}>Project title *</span><input required className={field} value={projectTitle} onChange={e => setProjectTitle(e.target.value)} /></label>
        <label className="md:col-span-2"><span className={label}>Scope of work and deliverables</span><textarea rows={4} className={field} value={scope} onChange={e => setScope(e.target.value)} placeholder="Pages, features, integrations and exclusions." /></label>
        <label><span className={label}>Estimated delivery timeline</span><input className={field} value={timeline} onChange={e => setTimeline(e.target.value)} placeholder="e.g. 10–15 working days" /></label>
        <label><span className={label}>Valid until</span><input type="date" className={field} value={validUntil} onChange={e => setValidUntil(e.target.value)} /></label>
      </div>
      <div><div className="mb-3 flex items-center justify-between"><div><h3 className="font-medium text-white">Itemised pricing</h3><p className="mt-1 text-xs text-gray-500">Website build, domain, hosting, portal, maintenance and other items.</p></div><button type="button" onClick={() => setItems(x => [...x, emptyItem()])} className="inline-flex items-center gap-1 rounded-lg border border-accent-500/30 px-3 py-2 text-xs text-accent-300"><Plus className="h-4 w-4" /> Add item</button></div>
        <div className="space-y-3">{items.map((item, i) => <div key={i} className="grid gap-3 rounded-xl border border-white/10 bg-ink-950/50 p-3 md:grid-cols-[minmax(0,1fr)_85px_140px_120px_32px] md:items-end">
          <label><span className={label}>Description</span><input className={field} value={item.description} onChange={e => setItems(x => x.map((v,j) => j === i ? { ...v, description: e.target.value } : v))} placeholder="Service or deliverable" /></label>
          <label><span className={label}>Qty</span><input type="number" min="0.01" step="0.01" className={field} value={item.quantity} onChange={e => setItems(x => x.map((v,j) => j === i ? { ...v, quantity: Number(e.target.value) } : v))} /></label>
          <label><span className={label}>Unit price</span><input type="number" min="0" step="0.01" className={field} value={item.unit_price} onChange={e => setItems(x => x.map((v,j) => j === i ? { ...v, unit_price: Number(e.target.value) } : v))} /></label>
          <label><span className={label}>Billing</span><select className={field} value={item.billing_type} onChange={e => setItems(x => x.map((v,j) => j === i ? { ...v, billing_type: e.target.value } : v))}><option value="one_time">One-time</option><option value="recurring">Recurring</option><option value="usage">Usage</option><option value="custom">Custom</option></select></label>
          <button type="button" onClick={() => setItems(x => x.length > 1 ? x.filter((_,j) => j !== i) : x)} className="mb-1 p-2 text-gray-500 hover:text-red-300"><Trash2 className="h-4 w-4" /></button>
          <div className="md:col-span-5 text-right text-xs text-gray-400">Line total: <strong className="text-white">{money(item.quantity * item.unit_price)}</strong></div>
        </div>)}</div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <label><span className={label}>Discount (KSh)</span><input type="number" min="0" max={subtotal} className={field} value={discount} onChange={e => setDiscount(Number(e.target.value))} /></label>
        <div className="rounded-xl border border-accent-500/20 bg-accent-500/5 p-4 text-sm"><div className="flex justify-between text-gray-400"><span>Subtotal</span><span>{money(subtotal)}</span></div><div className="mt-2 flex justify-between text-gray-400"><span>Discount</span><span>− {money(discount)}</span></div><div className="mt-3 flex justify-between border-t border-white/10 pt-3 font-semibold text-white"><span>Total</span><span>{money(total)}</span></div></div>
        <label className="md:col-span-2"><span className={label}>Payment terms</span><textarea rows={2} className={field} value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} /></label>
        <label className="md:col-span-2"><span className={label}>Terms and conditions</span><textarea rows={4} className={field} value={terms} onChange={e => setTerms(e.target.value)} /></label>
      </div>
      {!profileReady && <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-200">Complete the permanent company profile with business email, phone and authorised signatory before issuing client-ready quotations. Drafts can still be saved.</div>}
      <div className="flex justify-end gap-3"><button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-white/10 px-5 py-3 text-sm text-gray-300">Cancel</button><button disabled={saving} type="submit" className="inline-flex items-center gap-2 rounded-xl bg-accent-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save quotation</button></div>
    </form>}

    {activeQuote && <section className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3"><button onClick={() => setActiveQuote(null)} className="text-sm text-gray-400 hover:text-white">← Back to history</button><div className="flex flex-wrap gap-2"><button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-accent-600 px-4 py-3 text-sm font-semibold text-white"><Download className="h-4 w-4" /> Download / Print PDF</button>{activeQuote.status === 'draft' && <button onClick={() => void changeStatus('sent')} className="rounded-xl border border-white/10 px-4 py-3 text-sm text-gray-200"><Check className="mr-1 inline h-4 w-4" /> Mark sent</button>}{activeQuote.status === 'sent' && <><button onClick={() => void changeStatus('accepted')} className="rounded-xl border border-emerald-500/30 px-3 py-3 text-sm text-emerald-300">Mark accepted</button><button onClick={() => void changeStatus('rejected')} className="rounded-xl border border-red-500/30 px-3 py-3 text-sm text-red-300">Mark rejected</button></>}</div></div>
      <article id="avelixa-quote-print" className="avelixa-quotation-sheet mx-auto w-full max-w-[794px] bg-white p-3 text-slate-900 shadow-xl sm:p-5">
        <div className="quotation-frame">
          <header className="quotation-company-head">
            <img src="/logo.avif" alt="Avelixa logo" className="quotation-logo" />
            <div className="quotation-company-copy">
              <div className="quotation-company-name">AVELIXA</div>
              <div className="quotation-company-subtitle">WEBSITE &amp; DIGITAL SOLUTIONS</div>
              <div className="quotation-company-contact">
                {[issuerForPrint.address, issuerForPrint.phone, issuerForPrint.email, issuerForPrint.website].filter(Boolean).join('  ·  ')}
              </div>
              {(issuerForPrint.registrationNumber || issuerForPrint.kraPin) && <div className="quotation-company-contact">{[issuerForPrint.registrationNumber && 'Reg. No: ' + issuerForPrint.registrationNumber, issuerForPrint.kraPin && 'KRA PIN: ' + issuerForPrint.kraPin].filter(Boolean).join('  ·  ')}</div>}
            </div>
          </header>
          <div className="quotation-title-bar">QUOTATION FORM</div>
          <div className="quotation-meta-grid">
            <div className="quotation-client-box">
              <div><b>TO:</b><span>{activeQuote.client_name || 'CLIENT'}</span></div>
              <div><b>ATTN:</b><span>{activeQuote.client_contact_name || '—'}</span></div>
            </div>
            <div className="quotation-number-box">
              <div><b>Quotation No.:</b><span>{activeQuote.quote_number}</span></div>
              <div><b>Date:</b><span>{dateLabel(activeQuote.created_at)}</span></div>
            </div>
          </div>
          <table className="quotation-items-table">
            <colgroup><col style={{width:'6%'}}/><col style={{width:'9%'}}/><col style={{width:'51%'}}/><col style={{width:'17%'}}/><col style={{width:'17%'}}/></colgroup>
            <thead><tr><th>No.</th><th>QTY</th><th>PRODUCT DESCRIPTION</th><th>UNIT COST (KSH)</th><th>TOTAL COST (KSH)</th></tr></thead>
            <tbody>
              {lineItems.map((item,i)=><tr key={i}><td className="text-center">{i+1}.</td><td className="text-center">{item.quantity}</td><td>{item.description}</td><td className="text-right">{Number(item.unit_price).toLocaleString('en-KE',{minimumFractionDigits:2,maximumFractionDigits:2})}</td><td className="text-right">{(Number(item.quantity)*Number(item.unit_price)).toLocaleString('en-KE',{minimumFractionDigits:2,maximumFractionDigits:2})}</td></tr>)}
              {Array.from({length:Math.max(0,5-lineItems.length)},(_,i)=><tr className="quotation-empty-row" key={'blank-'+i}><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr>)}
            </tbody>
            <tfoot>
              <tr><td colSpan={3} className="quotation-amount-words">{amountInWords(Number(activeQuote.total_amount))}</td><td className="quotation-grand-label">GRAND TOTAL</td><td className="text-right quotation-grand-total">{Number(activeQuote.total_amount).toLocaleString('en-KE',{minimumFractionDigits:2,maximumFractionDigits:2})}</td></tr>
            </tfoot>
          </table>
          {activeQuote.description && <div className="quotation-scope"><b>PROJECT SCOPE:</b> {activeQuote.description}</div>}
          <div className="quotation-bottom">
            <section className="quotation-terms">
              <b>Terms and Conditions</b>
              <div>{activeQuote.terms_and_conditions || '• Quotation valid until ' + dateLabel(activeQuote.valid_until)}</div>
              {activeQuote.payment_terms && <div><b>Payment:</b> {activeQuote.payment_terms}</div>}
              {activeQuote.project_timeline && <div><b>Delivery:</b> {activeQuote.project_timeline}</div>}
            </section>
            <section className="quotation-signature">
              <div className="quotation-authorised">Authorizing Signature</div>
              {issuerForPrint.signatureDataUrl && <img src={issuerForPrint.signatureDataUrl} alt="Authorised signature" className="quotation-signature-image" />}
              <div className="quotation-signature-line"></div>
              <b>{issuerForPrint.signatoryName || 'Authorised Signatory'}</b>
              <span>{issuerForPrint.signatoryTitle || 'Avelixa'}</span>
              {issuerForPrint.stampDataUrl && <img src={issuerForPrint.stampDataUrl} alt="Company stamp" className="quotation-stamp" />}
            </section>
          </div>
          <footer className="quotation-footer">{issuerForPrint.website || 'AVELIXA'}{issuerForPrint.email ? '  |  ' + issuerForPrint.email : ''}{issuerForPrint.phone ? '  |  ' + issuerForPrint.phone : ''}</footer>
        </div>
      </article>
    </section>}

    {!showForm && !activeQuote && <>
      <section className="no-print grid gap-4 sm:grid-cols-3"><div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><div className="text-xs uppercase tracking-widest text-gray-500">All quotations</div><div className="mt-2 text-3xl text-white">{quotes.length}</div></div><div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><div className="text-xs uppercase tracking-widest text-gray-500">Accepted</div><div className="mt-2 text-3xl text-emerald-300">{quotes.filter(q => q.status === 'accepted').length}</div></div><div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"><div className="text-xs uppercase tracking-widest text-gray-500">Awaiting response</div><div className="mt-2 text-3xl text-amber-300">{quotes.filter(q => q.status === 'sent').length}</div></div></section>
      <section className="no-print overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]"><div className="flex items-center justify-between border-b border-white/10 px-5 py-4"><div><h2 className="font-medium text-white">Quotation history</h2><p className="mt-1 text-xs text-gray-500">Saved quotations remain available for future reference.</p></div><FileText className="h-5 w-5 text-accent-400" /></div>{quotes.length === 0 ? <div className="p-12 text-center"><FileText className="mx-auto mb-3 h-9 w-9 text-gray-600" /><p className="text-white">No quotations created yet</p><p className="mt-1 text-sm text-gray-500">Create your first client quotation to start the history.</p></div> : <div className="divide-y divide-white/5">{quotes.map(q => <button key={q.id} onClick={() => void openQuote(q.id)} className="flex w-full flex-col gap-3 px-5 py-4 text-left hover:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold text-white">{q.quote_number}</span><span className={'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ' + (q.status === 'accepted' ? 'bg-emerald-500/10 text-emerald-300' : q.status === 'rejected' ? 'bg-red-500/10 text-red-300' : q.status === 'sent' ? 'bg-blue-500/10 text-blue-300' : 'bg-amber-500/10 text-amber-300')}>{q.status}</span></div><div className="mt-1 truncate text-sm text-gray-300">{q.client_name || 'Unnamed client'} · {q.title}</div><div className="mt-1 text-xs text-gray-500">{dateLabel(q.created_at)} · Valid until {dateLabel(q.valid_until)}</div></div><div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end"><span className="font-semibold text-white">{money(q.total_amount)}</span><span className="text-xs text-accent-300">Open →</span></div></button>)}</div>}</section>
    </>}
    <div className="no-print text-center text-[11px] text-gray-600">Restricted to Avelixa Owner and Admin accounts. Operators, Connectors and Clients cannot manage quotations.</div>
  </div>;
}
