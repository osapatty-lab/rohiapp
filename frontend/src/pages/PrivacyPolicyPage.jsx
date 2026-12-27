import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Trash2, Mail, ArrowLeft } from 'lucide-react';
import api from '../services/api';

export default function PrivacyPolicyPage() {
  const [church, setChurch] = useState({
    name: 'Rohi Fellowship Church',
    email: 'hello@rohiapp.church',
    address: '14 Independence Avenue, Osu, Accra, Ghana'
  });

  useEffect(() => {
    api
      .get('/public/church-info')
      .then((res) => {
        if (res.data?.church) {
          setChurch((prev) => ({
            name: res.data.church.name || prev.name,
            email: res.data.church.email || prev.email,
            address: res.data.church.address || prev.address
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
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Privacy &amp; Data Protection
          </div>
          <h1 className="text-2xl font-extrabold text-ink dark:text-white sm:text-3xl">
            Privacy Policy
          </h1>
          <p className="text-xs text-slate-500">
            Last updated: December 27, 2026 &bull; {church.name} (&ldquo;RohiApp&rdquo;)
          </p>
        </header>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">1. Information We Collect</h2>
          <p>When you use RohiApp, we may collect the following information:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Account Information:</strong> Username, email address, password (stored securely hashed with bcrypt), and optional Google account sign-in identifier.</li>
            <li><strong>Profile &amp; Preferences:</strong> Optional profile photo, bio, preferred Scripture translation, worship style preferences, privacy toggles, and notification preferences.</li>
            <li><strong>Devotional Activity:</strong> Completed devotions, reading streaks, achievement badges, bookmarked devotions, sermon notes, and event reminders.</li>
            <li><strong>Community Content (UGC):</strong> Comments, replies, prayer requests, testimonies (including anonymous submissions), group chat messages, and safety reports you submit.</li>
            <li><strong>Giving &amp; Donations Metadata:</strong> If you choose to give voluntarily through our integrated payment partner (Paystack), we record your name, email, amount, currency, category, and payment reference. We never collect or store full card numbers or mobile money PINs.</li>
          </ul>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">2. How We Use Your Information</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Provide daily devotions, Scripture reading, sermon notes, event reminders, and community features.</li>
            <li>Track your personal devotional streaks, bookmarks, and badges.</li>
            <li>Deliver account verification, password reset, and church communication emails.</li>
            <li>Protect community safety by enforcing moderation policies, reports, and user blocks.</li>
            <li>Generate receipts and records for voluntary charitable contributions.</li>
          </ul>
          <p className="font-medium text-ink dark:text-white">
            We do not sell, rent, or trade your personal information to third parties or advertisers.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">3. Offline &amp; Local Device Storage</h2>
          <p>
            RohiApp uses browser/device storage and a service worker cache to keep your session active, remember display preferences (such as dark mode and high-contrast mode), and allow offline reading of recent devotions and cached audio. You can clear this data at any time through your browser or device settings.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">4. Children&rsquo;s Privacy</h2>
          <p>
            RohiApp is intended for general audiences and users aged 13 and older. We do not knowingly collect personal information from children under 13 without parental consent. If you believe a child has provided personal data, please contact us so we can promptly remove it.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">5. Your Rights &amp; Privacy Controls</h2>
          <p>
            You may view, update, or export your personal details, adjust profile visibility, manage notification preferences, and unblock/block other community members directly inside your <Link to="/profile" className="font-semibold text-primary hover:underline">Profile &amp; Settings</Link> page.
          </p>
        </section>

        <section
          id="data-deletion"
          className="scroll-mt-24 space-y-2 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-sm leading-relaxed text-slate-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-slate-200"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-rose-700 dark:text-rose-300">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            6. Account &amp; Data Deletion
          </h2>
          <p>
            You can permanently delete your RohiApp account and associated personal data at any time using either method:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>In-App Deletion:</strong> Sign in, go to{' '}
              <Link to="/profile" className="font-semibold text-primary hover:underline">
                Profile &amp; Settings
              </Link>
              , scroll to <strong>Danger Zone &rarr; Delete Account</strong>, enter your password (if applicable), type <code>DELETE</code>, and confirm.
            </li>
            <li>
              <strong>Email Request:</strong> If you cannot access your account, email{' '}
              <a href={`mailto:${church.email}?subject=RohiApp%20Data%20Deletion%20Request`} className="font-semibold text-primary hover:underline">
                {church.email}
              </a>{' '}
              from your registered email address with the subject &ldquo;RohiApp Data Deletion Request&rdquo;. We process deletion requests within 7 business days.
            </li>
          </ul>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            When deleted, your profile, credentials, sermon notes, bookmarks, reading history, event reminders, and comments are permanently removed. Financial records for voluntary donations required for legal/accounting compliance may be retained in anonymized form.
          </p>
        </section>

        <section className="space-y-2 border-t border-slate-200 pt-5 text-sm leading-relaxed text-slate-700 dark:border-darkborder dark:text-slate-300">
          <h2 className="text-base font-bold text-ink dark:text-white">7. Contact Us</h2>
          <p className="flex flex-wrap items-center gap-2">
            <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{church.name}</span>
            <span>&bull;</span>
            <a href={`mailto:${church.email}`} className="font-semibold text-primary hover:underline">
              {church.email}
            </a>
          </p>
          {church.address && <p className="text-xs text-slate-500">{church.address}</p>}
        </section>
      </article>
    </div>
  );
}
