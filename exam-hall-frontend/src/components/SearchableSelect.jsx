import { useEffect, useRef, useState } from "react";

/**
 * NEW -- generic searchable dropdown. Backs every "pick a staff member /
 * rep / hall" action in the Allocate Exams workflow, replacing the old
 * "type someone's email" pattern with a real, filterable list pulled
 * straight from the database.
 *
 * Props:
 *  - fetchOptions(query) -> Promise<Array<{ id, label, sublabel }>>
 *  - onSelect(option)
 *  - placeholder
 */
export default function SearchableSelect({ fetchOptions, onSelect, placeholder = "Search..." }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef(null);
  const debounceRef = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      try {
        const results = await fetchOptions(query);
        setOptions(results || []);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(debounceRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open]);

  return (
    <div ref={boxRef} className="relative">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        className="input w-56"
      />
      {open && (
        <div className="absolute z-10 mt-1 max-h-56 w-64 overflow-y-auto rounded-field bg-panel p-1 shadow-lg">
          {loading && <p className="px-3 py-2 text-xs text-muted">Searching...</p>}
          {!loading && options.length === 0 && <p className="px-3 py-2 text-xs text-muted">No matches.</p>}
          {!loading &&
            options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  onSelect(opt);
                  setQuery("");
                  setOpen(false);
                }}
                className="block w-full rounded-field px-3 py-2 text-left text-sm hover:bg-panelSoft"
              >
                <span className="font-medium">{opt.label}</span>
                {opt.sublabel && <span className="ml-2 text-xs text-muted">{opt.sublabel}</span>}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
