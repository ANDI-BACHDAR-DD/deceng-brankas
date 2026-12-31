import { SITE } from "@/lib/site";

/** Who made this. A vault asks for trust, so its maker signs it. */
export function About() {
  const { author, sisters, repository } = SITE;
  const link = "font-semibold underline decoration-line-strong underline-offset-[5px] transition-colors hover:decoration-gold";
  return (
    <section id="about" aria-labelledby="about-title" className="mt-24 scroll-mt-24 border-t pt-14 md:mt-32 md:pt-20">
      <div className="grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-20">
        <div>
          <p className="text-[15px] text-muted">Designed and built by</p>
          <h2 id="about-title" className="mt-2 max-w-[14ch] text-[36px] leading-[1.02] font-bold tracking-[-0.045em] sm:text-[52px]">{author.name}</h2>
          <p className="mt-6 max-w-[52ch] text-[17px] leading-relaxed text-muted">You shouldn&apos;t have to take the word of a stranger for a vault. The source code is open, the encryption is what your browser already has built in, and the part that splits the key is short enough to read.</p>
        </div>
        <dl className="self-end divide-y border-y text-[15px]">
          <div className="flex justify-between gap-6 py-4"><dt className="text-muted">Portfolio</dt><dd><a className={link} href={author.url} target="_blank" rel="me noopener noreferrer">andi-bachdar-dd.vercel.app</a></dd></div>
          <div className="flex justify-between gap-6 py-4"><dt className="text-muted">Get in touch</dt><dd><a className={link} href={author.linkedin} target="_blank" rel="me noopener noreferrer">LinkedIn</a></dd></div>
          <div className="flex justify-between gap-6 py-4"><dt className="text-muted">Source code</dt><dd><a className={link} href={repository} target="_blank" rel="noopener noreferrer">GitHub</a></dd></div>
          {sisters.map((sister) => <div key={sister.name} className="flex justify-between gap-6 py-4"><dt className="text-muted">For {sister.about}</dt><dd><a className={link} href={sister.url} target="_blank" rel="noopener noreferrer">{sister.name}</a></dd></div>)}
        </dl>
      </div>
    </section>
  );
}
