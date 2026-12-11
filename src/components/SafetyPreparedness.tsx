import { PhoneCall, ShieldCheck, ClipboardList } from 'lucide-react';
import type { KarnatakaDistrict } from '../data/karnatakaDistricts';
import type { RiskLevel } from '../types/flood';
import { getRiskStyles, getSafetyGuidance } from '../utils/floodRisk';

interface SafetyPreparednessProps {
  district: KarnatakaDistrict;
  riskLevel: RiskLevel;
}

const HELPLINES = [
  { label: 'National Emergency Response', number: '112', scope: 'Police, Fire & Rescue' },
  { label: 'Karnataka State Disaster Helpline', number: '1070', scope: 'SEOC Control Room (24×7)' },
  { label: 'District Disaster Control Room', number: '1077', scope: 'All 31 Districts' },
  { label: 'KSNDMC Weather & Flood Desk', number: '080-22340676', scope: 'Varuna Mitra / Bengaluru' },
];

export function SafetyPreparedness({ district, riskLevel }: SafetyPreparednessProps) {
  const guidance = getSafetyGuidance(riskLevel);
  const styles = getRiskStyles(riskLevel);

  return (
    <section
      id="preparedness"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Safety Instructions &amp; Emergency Preparedness — {district.name}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Actionable protocol aligned to the district&apos;s current flood risk level ({styles.label}).
          </p>
        </div>
        <span className={`text-xs font-bold whitespace-nowrap ${styles.textClass}`}>
          Active Protocol: {styles.shortLabel.toUpperCase()}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-5">
        {/* Column 1: Immediate Safety Instructions */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="w-4 h-4 text-sky-700" aria-hidden="true" />
            <h3>{guidance.headline}</h3>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-700">
            {guidance.immediateActions.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                <span className="font-mono text-xs text-sky-700 font-semibold mt-1">
                  0{idx + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 2: Household Preparedness Checklist */}
        <div className="space-y-3 md:border-l md:border-slate-100 md:pl-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ClipboardList className="w-4 h-4 text-teal-600" aria-hidden="true" />
            <h3>Household Emergency Readiness</h3>
          </div>
          <ul className="space-y-2.5 text-sm text-slate-700">
            {guidance.preparednessChecklist.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-600 mt-2 shrink-0" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Column 3: Karnataka Emergency Contacts */}
        <div className="space-y-3 md:border-l md:border-slate-100 md:pl-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <PhoneCall className="w-4 h-4 text-sky-700" aria-hidden="true" />
            <h3>Karnataka Emergency Helplines</h3>
          </div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-slate-50/60">
            {HELPLINES.map((line) => (
              <div key={line.number} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-slate-900">{line.label}</div>
                  <div className="text-[11px] text-slate-500">{line.scope}</div>
                </div>
                <a
                  href={`tel:${line.number.replace(/[^0-9]/g, '')}`}
                  className="font-mono tabular-nums text-sm font-bold text-sky-700 hover:text-sky-900 whitespace-nowrap"
                >
                  {line.number}
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
