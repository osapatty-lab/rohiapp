import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';

const VERSIONS = ['NIV', 'ESV', 'KJV'];

export default function ScriptureViewer({ reference, defaultText, versions = {}, preferredVersion = 'NIV' }) {
  const [selected, setSelected] = useState(
    VERSIONS.includes(preferredVersion) ? preferredVersion : 'NIV'
  );

  const displayText = versions?.[selected] || defaultText;

  return (
    <section
      className="rounded-2xl border border-accent/30 bg-gradient-to-br from-[#00822B] via-[#005C20] to-[#082A16] p-6 text-white shadow-md"
      aria-label="Daily Scripture"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-[#F4CA64]" aria-hidden="true" />
          <span className="text-sm font-bold uppercase tracking-wider text-[#F4CA64]">
            {reference || 'Daily Scripture'}
          </span>
        </div>

        <div className="inline-flex rounded-xl bg-white/15 p-1 backdrop-blur-sm" role="tablist" aria-label="Scripture versions">
          {VERSIONS.map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={selected === v}
              onClick={() => setSelected(v)}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                selected === v
                  ? 'bg-white text-secondary shadow-sm'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <blockquote className="text-lg font-medium leading-relaxed md:text-xl">
        &ldquo;{displayText}&rdquo;
      </blockquote>
    </section>
  );
}
