export default function Spinner({ label }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      {label && <span className="text-sm">{label}</span>}
    </span>
  );
}