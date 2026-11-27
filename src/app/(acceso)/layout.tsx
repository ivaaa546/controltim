export default function LayoutDeAcceso({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 p-4">
      <p className="text-center text-2xl font-semibold">ControlTim</p>
      {children}
    </main>
  );
}
