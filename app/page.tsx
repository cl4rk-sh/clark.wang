export default function Home() {
  return (
    <main
      className="flex min-h-dvh items-center justify-center bg-slate-950 px-8"
      style={{ fontFamily: "var(--font-instrument-serif), serif" }}
    >
      <div className="max-w-xl">
        <h1 className="text-5xl tracking-tight text-white md:text-7xl">
          Hi, I&apos;m Clark.
        </h1>
        <p className="mt-6 text-2xl leading-snug text-white/70 md:text-3xl md:leading-snug">
          I&apos;m 18, a student at Vanderbilt University, and a private pilot.
          I run a consumer app startup, and I&apos;m based in San Francisco and
          Nashville.
        </p>
        <a
          href="mailto:me@clark.wang"
          className="mt-10 inline-block text-xl text-white/70 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white"
        >
          me@clark.wang
        </a>
      </div>
    </main>
  );
}
