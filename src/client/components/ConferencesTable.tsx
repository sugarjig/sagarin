import React, { useState } from 'react';
import { ConferenceRanking } from '../../shared/types.js';
import { ChevronUp, ChevronDown, ChevronsUpDown, Layers, Shield } from 'lucide-react';

interface ConferencesTableProps {
  conferences: ConferenceRanking[];
}

type ConfSortField = 'rank' | 'name' | 'centralMean' | 'simpleAverage' | 'win50' | 'teamsCount';

export const ConferencesTable: React.FC<ConferencesTableProps> = ({ conferences }) => {
  const [sortBy, setSortBy] = useState<ConfSortField>('rank');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [divisionFilter, setDivisionFilter] = useState<string>('ALL');

  const handleSort = (field: ConfSortField) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder(field === 'name' || field === 'rank' ? 'asc' : 'desc');
    }
  };

  const filteredConferences = conferences.filter((c) => {
    if (divisionFilter === 'ALL') return true;
    return c.division === divisionFilter;
  });

  const sortedConferences = [...filteredConferences].sort((a, b) => {
    const multiplier = sortOrder === 'desc' ? -1 : 1;
    let valA: any = a[sortBy] ?? 0;
    let valB: any = b[sortBy] ?? 0;

    if (sortBy === 'name') {
      valA = a.name.toLowerCase();
      valB = b.name.toLowerCase();
    }

    if (valA < valB) return -1 * multiplier;
    if (valA > valB) return 1 * multiplier;
    return 0;
  });

  const maxCentralMean = Math.max(...conferences.map((c) => Math.max(0, c.centralMean)), 100);

  const renderSortIcon = (field: ConfSortField) => {
    if (sortBy !== field) {
      return <ChevronsUpDown className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400" />;
    }
    return sortOrder === 'asc' ? (
      <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
    ) : (
      <ChevronDown className="w-3.5 h-3.5 text-amber-400" />
    );
  };

  return (
    <div className="space-y-4">
      {/* Filter and Description Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Conference Strength Rankings</h2>
            <p className="text-xs text-slate-400">
              Evaluated using Jeff Sagarin's Central Mean (weighted tri-mean) and WIN50% round-robin expectation.
            </p>
          </div>
        </div>

        {/* Division toggle */}
        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-xs">
          <button
            onClick={() => setDivisionFilter('ALL')}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              divisionFilter === 'ALL'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All Conferences
          </button>
          <button
            onClick={() => setDivisionFilter('A')}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              divisionFilter === 'A'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            FBS (Div I-A)
          </button>
          <button
            onClick={() => setDivisionFilter('AA')}
            className={`px-3 py-1 rounded-md font-medium transition-colors ${
              divisionFilter === 'AA'
                ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            FCS (Div I-AA)
          </button>
        </div>
      </div>

      {/* Conference Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-800 text-sm">
            <thead className="bg-slate-950/80 sticky top-0 z-10 backdrop-blur-md">
              <tr>
                <th
                  className="px-4 py-3 text-left text-xs font-semibold text-slate-400 cursor-pointer select-none group hover:text-slate-200"
                  onClick={() => handleSort('rank')}
                >
                  <div className="flex items-center gap-1.5">
                    <span>#</span>
                    {renderSortIcon('rank')}
                  </div>
                </th>

                <th
                  className="px-4 py-3 text-left text-xs font-semibold text-slate-400 cursor-pointer select-none group hover:text-slate-200"
                  onClick={() => handleSort('name')}
                >
                  <div className="flex items-center gap-1.5">
                    <span>Conference</span>
                    {renderSortIcon('name')}
                  </div>
                </th>

                <th
                  className="px-4 py-3 text-right text-xs font-semibold text-slate-400 cursor-pointer select-none group hover:text-slate-200"
                  onClick={() => handleSort('centralMean')}
                >
                  <div className="flex items-center gap-1.5 justify-end">
                    <span className="text-amber-400">Central Mean</span>
                    {renderSortIcon('centralMean')}
                  </div>
                </th>

                <th
                  className="px-4 py-3 text-right text-xs font-semibold text-slate-400 cursor-pointer select-none group hover:text-slate-200"
                  onClick={() => handleSort('simpleAverage')}
                >
                  <div className="flex items-center gap-1.5 justify-end">
                    <span>Simple Average</span>
                    {renderSortIcon('simpleAverage')}
                  </div>
                </th>

                <th
                  className="px-4 py-3 text-right text-xs font-semibold text-slate-400 cursor-pointer select-none group hover:text-slate-200"
                  onClick={() => handleSort('win50')}
                >
                  <div className="flex items-center gap-1.5 justify-end">
                    <span className="text-sky-400">WIN 50%</span>
                    {renderSortIcon('win50')}
                  </div>
                </th>

                <th
                  className="px-4 py-3 text-center text-xs font-semibold text-slate-400 cursor-pointer select-none group hover:text-slate-200"
                  onClick={() => handleSort('teamsCount')}
                >
                  <div className="flex items-center gap-1.5 justify-center">
                    <span>Teams</span>
                    {renderSortIcon('teamsCount')}
                  </div>
                </th>

                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 min-w-[140px]">
                  Power Spectrum
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/60 bg-slate-900">
              {sortedConferences.map((conf) => {
                const percent = Math.max(0, Math.min(100, (conf.centralMean / maxCentralMean) * 100));

                return (
                  <tr
                    key={conf.name}
                    className="hover:bg-slate-800/60 transition-colors"
                  >
                    <td className="px-4 py-3 whitespace-nowrap font-mono font-bold text-slate-400">
                      #{conf.rank}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Shield className="w-4 h-4 text-slate-500" />
                        <span className="font-bold text-white tracking-wide">
                          {conf.name}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded font-mono font-medium ${
                            conf.division === 'A'
                              ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20'
                              : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          }`}
                        >
                          {conf.division}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-right font-mono font-bold text-amber-400 text-base">
                      {conf.centralMean.toFixed(2)}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-right font-mono text-slate-300">
                      {conf.simpleAverage.toFixed(2)}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-right font-mono text-sky-300 font-semibold">
                      {conf.win50.toFixed(2)}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-center font-mono text-slate-400">
                      {conf.teamsCount ?? '-'}
                    </td>

                    {/* Progress Bar Visual */}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
