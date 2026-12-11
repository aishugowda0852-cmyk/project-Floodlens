import { LocateFixed, Loader2 } from 'lucide-react';

interface TopBarProps {
  locating: boolean;
  onDetectLocation: () => void;
}

export function TopBar({ locating, onDetectLocation }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <a
          href="#overview"
          className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-600 rounded"
        >
          Flood<span className="text-teal-600">Lens</span>
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          <a
            href="#overview"
            className="hover:text-sky-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Overview
          </a>
          <a
            href="#karnataka-map"
            className="hover:text-sky-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Karnataka Map
          </a>
          <a
            href="#forecast"
            className="hover:text-sky-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Forecast
          </a>
          <a
            href="#warnings"
            className="hover:text-sky-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Early Warnings
          </a>
          <a
            href="#preparedness"
            className="hover:text-sky-700 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Preparedness
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onDetectLocation}
            disabled={locating}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 min-h-[40px]"
          >
            {locating ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <LocateFixed className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{locating ? 'Locating...' : 'Detect Location'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
