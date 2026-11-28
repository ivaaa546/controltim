export default function LayoutDeAcceso({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5 p-4">
      <p className="flex items-center justify-center gap-3 text-2xl font-semibold">
        <span
          aria-hidden="true"
          className="flex size-10 items-center justify-center rounded-xl bg-marca text-sm font-bold text-sobre-marca"
        >
          CT
        </span>
        ControlTim
      </p>
      <div className="flex flex-col gap-5 rounded-2xl border border-linea bg-superficie p-6">
        {children}
      </div>
    </main>
  );
}
