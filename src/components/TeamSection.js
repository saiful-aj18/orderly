'use client';

/**
 * File: src/components/TeamSection.js   (NEW)
 * Team cards. Names/roles/photos come from src/lib/storefront-content.js (teamContent).
 * No photo? A soft avatar with an emoji is shown instead.
 */
import Image from 'next/image';
import { useLanguage } from '@/components/provider/languageproviders';
import { teamContent, pick } from '@/lib/storefront-content';

export default function TeamSection() {
  const { language } = useLanguage();

  return (
    <section
      id="team"
      aria-labelledby="team-title"
      className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-12 sm:scroll-mt-28 sm:px-5 sm:pb-16 md:px-8"
    >
      <div data-reveal className="text-center">
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-orange-700 sm:text-xs sm:tracking-[.24em]">
          {pick(teamContent.eyebrow, language)}
        </p>

        <h2
          id="team-title"
          className="mt-3 text-3xl font-black tracking-[-.045em] text-stone-950 sm:text-4xl md:text-5xl"
        >
          {pick(teamContent.title, language)}
        </h2>
      </div>

      <ul className="mt-8 grid grid-cols-2 gap-4 sm:mt-10 sm:gap-6 lg:grid-cols-4">
        {teamContent.members.map((member) => {
          const name = pick(member.name, language);
          const role = pick(member.role, language);

          return (
            <li
              key={member.name.en}
              data-reveal
              className="rounded-3xl border border-stone-200 bg-white p-4 text-center shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md sm:p-6"
            >
              {member.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <Image
                  src={member.image}
                  alt={`${name} - ${role}`}
                  loading="lazy"
                  className="mx-auto h-24 w-24 rounded-full object-cover ring-4 ring-orange-100 sm:h-28 sm:w-28"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-orange-50 text-4xl ring-4 ring-orange-100 sm:h-28 sm:w-28 sm:text-5xl"
                >
                  {member.emoji || '🍽️'}
                </div>
              )}

              <h3 className="mt-4 text-base font-black text-stone-950 sm:text-lg">
                {name}
              </h3>

              <p className="mt-1 text-xs font-bold uppercase tracking-[.14em] text-orange-700 sm:text-[13px]">
                {role}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
