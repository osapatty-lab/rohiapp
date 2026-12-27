import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock, ExternalLink, MessageCircle, Globe, Church, Loader2, ShieldCheck, FileText } from 'lucide-react';
import api, { normalizeHref } from '../services/api';

export default function AboutChurchPage() {
  const [church, setChurch] = useState(null);
  const [socialLinks, setSocialLinks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/public/church-info')
      .then((res) => {
        setChurch(res.data?.church || null);
        setSocialLinks(Array.isArray(res.data?.socialLinks) ? res.data.socialLinks : []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const info = church || {
    name: 'Rohi Fellowship Church',
    tagline: 'Raising a Spirit-led generation rooted in Scripture',
    about: 'We are a vibrant, welcoming community passionate about daily devotion, authentic worship, and serving our city.',
    address: '14 Independence Avenue, Osu, Accra, Ghana',
    latitude: 5.56,
    longitude: -0.1816,
    map_query: 'Osu, Accra, Ghana',
    phone: '+233 30 200 1234',
    whatsapp: '+233502001234',
    email: 'hello@rohiapp.church',
    service_times: 'Sundays 8:00 AM & 10:30 AM • Wednesdays 6:30 PM (Bible Study)'
  };

  const lat = Number(info.latitude) || 5.56;
  const lon = Number(info.longitude) || -0.1816;
  const delta = 0.012;
  const mapEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lon - delta}%2C${lat - delta}%2C${lon + delta}%2C${lat + delta}&layer=mapnik&marker=${lat}%2C${lon}`;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(info.map_query || info.address || `${lat},${lon}`)}`;
  const cleanPhone = String(info.phone || '').replace(/[^+\d]/g, '');
  const cleanWhatsapp = String(info.whatsapp || info.phone || '').replace(/[^\d]/g, '');

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="card p-5 sm:p-8 space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
          <Church className="h-3.5 w-3.5" aria-hidden="true" />
          About Our Church
        </div>
        <h1 className="text-2xl font-extrabold text-ink dark:text-white sm:text-3xl">{info.name}</h1>
        {info.tagline && <p className="text-sm font-semibold text-primary">{info.tagline}</p>}
        <p className="max-w-3xl text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">{info.about}</p>
        {info.service_times && (
          <div className="inline-flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-xs font-semibold text-ink dark:bg-slate-800 dark:text-slate-100">
            <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{info.service_times}</span>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Map */}
        <div className="card overflow-hidden lg:col-span-7">
          <div className="aspect-[16/10] w-full bg-slate-100 dark:bg-slate-800">
            <iframe
              title={`${info.name} location map`}
              src={mapEmbedUrl}
              className="h-full w-full border-0"
              loading="lazy"
            />
          </div>
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-sm text-ink dark:text-white">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{info.address}</span>
            </div>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary shrink-0 py-2 text-xs"
            >
              Get Directions
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Contact & Socials */}
        <div className="card p-5 space-y-5 lg:col-span-5">
          <h2 className="text-base font-extrabold text-ink dark:text-white">Contact &amp; Connect</h2>

          <div className="space-y-3 text-sm">
            {info.phone && (
              <a
                href={`tel:${cleanPhone}`}
                className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-primary dark:border-darkborder"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Phone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Phone</p>
                  <p className="truncate font-bold text-ink dark:text-white">{info.phone}</p>
                </div>
              </a>
            )}

            {cleanWhatsapp && (
              <a
                href={`https://wa.me/${cleanWhatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-emerald-500 dark:border-darkborder"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">WhatsApp</p>
                  <p className="truncate font-bold text-ink dark:text-white">Chat with us on WhatsApp</p>
                </div>
              </a>
            )}

            {info.email && (
              <a
                href={`mailto:${info.email}`}
                className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-primary dark:border-darkborder"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                  <Mail className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase text-slate-400">Email</p>
                  <p className="truncate font-bold text-ink dark:text-white">{info.email}</p>
                </div>
              </a>
            )}
          </div>

          {socialLinks.length > 0 && (
            <div className="border-t border-slate-200 pt-4 dark:border-darkborder">
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-slate-400">Social Media</p>
              <div className="flex flex-wrap gap-2">
                {socialLinks.map((s) => (
                  <a
                    key={s.id}
                    href={normalizeHref(s.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary py-1.5 text-xs capitalize"
                  >
                    <Globe className="h-3.5 w-3.5 text-primary" />
                    {s.platform_name}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Legal & Privacy */}
      <div className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-extrabold text-ink dark:text-white">Legal &amp; Privacy</h2>
          <p className="text-xs text-slate-500">Review our privacy practices, data deletion instructions, and community guidelines.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/privacy" className="btn-secondary py-1.5 text-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Privacy Policy
          </Link>
          <Link to="/terms" className="btn-secondary py-1.5 text-xs">
            <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Terms of Service
          </Link>
        </div>
      </div>
    </div>
  );
}
