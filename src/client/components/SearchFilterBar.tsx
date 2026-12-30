import React from 'react';
import { Search, X, Filter } from 'lucide-react';

interface SearchFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  selectedConference: string;
  onConferenceChange: (conf: string) => void;
  conferences: string[];
  selectedDivision: string;
  onDivisionChange: (division: string) => void;
  showSubModels: boolean;
  onToggleSubModels: () => void;
  resultsCount: number;
}

export const SearchFilterBar: React.FC<SearchFilterBarProps> = ({
  search,
  onSearchChange,
  selectedConference,
  onConferenceChange,
  conferences,
  selectedDivision,
  onDivisionChange,
  showSubModels,
  onToggleSubModels,
  resultsCount,
}) => {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Search bar */}
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search teams or conferences (e.g., Ohio State, Georgia, SEC)..."
            className="w-full pl-9 pr-9 py-2 bg-slate-950 border border-slate-700/80 rounded-lg text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500"
          />
          {search && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Conference Dropdown */}
        <div className="flex items-center gap-2">
          <div className="relative min-w-[200px]">
            <select
              value={selectedConference}
              onChange={(e) => onConferenceChange(e.target.value)}
              aria-label="Filter by conference"
              className="w-full appearance-none bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-2 pr-8 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 cursor-pointer"
            >
              <option value="ALL">All Conferences ({conferences.length})</option>
              {conferences.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
              <Filter className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      </div>

      {/* Division and Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80 text-xs">
        {/* Division Buttons */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
          <button
            onClick={() => onDivisionChange('ALL')}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              selectedDivision === 'ALL'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All Divisions
          </button>
          <button
            onClick={() => onDivisionChange('A')}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              selectedDivision === 'A'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            FBS (Div I-A)
          </button>
          <button
            onClick={() => onDivisionChange('AA')}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              selectedDivision === 'AA'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            FCS (Div I-AA)
          </button>
        </div>

        {/* Right tools */}
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleSubModels}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
              showSubModels
                ? 'bg-sky-500/10 border-sky-500/30 text-sky-400'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {showSubModels ? 'Hide Sub-Models' : 'Show Sub-Models (Predictor, Golden Mean, Recent)'}
          </button>

          <span className="text-slate-400 text-xs font-mono">
            Showing <strong className="text-white">{resultsCount}</strong> teams
          </span>
        </div>
      </div>
    </div>
  );
};
