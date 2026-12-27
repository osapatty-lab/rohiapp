import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, ShieldAlert, Mail, ArrowLeft } from 'lucide-react';
import api from '../services/api';

export default function TermsPage() {
  const [church, setChurch] = useState({
    name: 'Rohi Fellowship Church',
    email: 'hello@rohiapp.church'
  });

  useEffect(() => {
    api
      .get('/public/church-info')
      .then((res) => {
        if (res.data?.church) {
          setChurch((prev) => ({
            name: res.data.church.name || prev.name,
            email: res.data.church.email || prev.email
          }));
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in-up">
      <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to Today&rsquo;s Devotion
      </Link>

      <article className="card space-y-6 p-6 sm:p-8">
        <header className="space-y-2 border-b border-slate-200 pb-5 dark:border-darkborder">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Community Guidelines &amp; Terms
          </div>
          <h1 className="text-2xl font-extrabold text-ink dark:text-white sm:text-3xl">
            Terms of Service
          </h1>
          <p className="text-xs text-slate-500">
            Last updated: December 27, 2026 &bull; {church.name} (&ldquo;RohiApp&rdquo;)
          </p>
        </header>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">1. Acceptance of Terms</h2>
          <p>
            By creating an account or using RohiApp, you agree to these Terms of Service and our{' '}
            <Link to="/privacy" className="font-semibold text-primary hover:underline">
              Privacy Policy
            </Link>
            . If you do not agree, please discontinue use of the app.
          </p>
        </section>

        <section className="space-y-2 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm leading-relaxed text-slate-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-slate-200">
          <h2 className="flex items-center gap-2 text-base font-bold text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            2. Zero-Tolerance Policy for Objectionable Content &amp; Abusive Users
          </h2>
          <p>
            RohiApp is a safe, encouraging Christian community. We enforce a strict <strong>zero-tolerance policy</strong> toward objectionable content and abusive behavior, including:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Hate speech, harassment, bullying, threats, or personal attacks.</li>
            <li>Sexually explicit, violent, defamatory, or unlawful content.</li>
            <li>Spam, scams, phishing links, or unauthorized commercial solicitations.</li>
            <li>Impersonating church leaders, moderators, or other members.</li>
          </ul>
          <p>
            <strong>Reporting &amp; Blocking:</strong> Every comment, testimony, prayer request, and group message can be reported to our moderation team using the <strong>Report</strong> button. You may also immediately <strong>block</strong> any user to hide their posts from your feed and manage blocked accounts in{' '}
            <Link to="/profile" className="font-semibold text-primary hover:underline">
              Profile &amp; Settings
            </Link>
            . Our moderation team reviews reports promptly and may remove offending content and suspend or permanently ban violating accounts.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">3. User Accounts &amp; Responsibilities</h2>
          <p>
            You are responsible for maintaining the confidentiality of your account credentials and for activity conducted under your account. You may delete your account at any time from{' '}
            <Link to="/profile" className="font-semibold text-primary hover:underline">
              Profile &amp; Settings
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">4. Voluntary Charitable Giving</h2>
          <p>
            All tithes, offerings, and donations made through RohiApp are 100% voluntary charitable contributions processed via Paystack to support the ministry of {church.name}. Contributions do not unlock paid digital features, subscriptions, or in-app goods.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">5. Content &amp; Intellectual Property</h2>
          <p>
            Devotionals, audio meditations, and branding provided in RohiApp belong to {church.name} or their respective copyright holders. You retain ownership of the sermon notes, prayers, and reflections you create, while granting us a limited license to display content you choose to post publicly in the community.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">6. Disclaimer &amp; Contact</h2>
          <p>
            RohiApp is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability. For questions about these Terms or to report abuse, contact us at:
          </p>
          <p className="flex flex-wrap items-center gap-2">
            <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{church.name}</span>
            <span>&bull;</span>
            <a href={`mailto:${church.email}`} className="font-semibold text-primary hover:underline">
              {church.email}
            </a>
          </p>
        </section>
      </article>
    </div>
  );
}
