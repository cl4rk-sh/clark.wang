export default function Home() {
  return (
    <main
      className="flex min-h-dvh flex-col items-center justify-center bg-slate-950 px-6 text-center"
      style={{ fontFamily: "var(--font-instrument-serif), serif" }}
    >
      <h1 className="text-5xl tracking-tight text-white md:text-7xl">
        Clark Wang
      </h1>
      <p className="mt-4 text-2xl italic text-white/70 md:text-3xl">
        Coming soon.
      </p>
      <a
        href="mailto:me@clark.wang"
        className="mt-10 text-xl text-white/70 underline decoration-white/30 underline-offset-4 transition-colors hover:text-white hover:decoration-white"
      >
        me@clark.wang
      </a>
    </main>
  );
}
