/**
 * SidebarCard Component
 * Card reutilizable para sidebars con icono y título
 */

import type { ReactNode } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from "./Card";
import { cn } from "@/lib/utils";


interface SidebarCardProps {
  icon: string;
  title: string;
  children: ReactNode;
}

export function SidebarCard({ icon, title, children }: SidebarCardProps) {
  return (
    <Card variant="elevated" padding="none" className="overflow-hidden border-dark-800/30">
      <div className="p-5">
        <h3 className="text-xs font-bold text-dark-400 uppercase tracking-[0.15em] mb-5 flex items-center gap-2.5">
          <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary-500/10 text-primary-400 text-lg shadow-inner">
            {icon}
          </span>
          {title}
        </h3>
        <div className="pl-1">
          {children}
        </div>
      </div>
    </Card>
  );
}

// Variantes específicas
interface TipItem {
  text: string;
  color?: string;
}

interface TipsCardProps {
  icon?: string;
  title?: string;
  tips: (string | TipItem)[];
}

export function TipsCard({ icon = '💡', title = 'Tips', tips }: TipsCardProps) {
  const normalizedTips = tips.map(t => typeof t === 'string' ? { text: t } : t);

  return (
    <SidebarCard icon={icon} title={title}>
      <ul className="space-y-4 text-sm text-dark-400">
        {normalizedTips.map((tip, i) => (
          <li key={i} className="flex items-start gap-3 group">
            <span className={cn(
              "flex-shrink-0 w-1.5 h-1.5 rounded-full mt-1.5 transition-all group-hover:scale-150",
              tip.color || 'bg-primary-500 shadow-[0_0_8px_rgba(139,92,246,0.5)]'
            )}></span>
            <span className="leading-relaxed group-hover:text-dark-200 transition-colors">{tip.text}</span>
          </li>
        ))}
      </ul>
    </SidebarCard>
  );
}

interface Step {
  number: number;
  text: string;
}

interface HowItWorksCardProps {
  icon?: string;
  title?: string;
  steps: (string | Step)[];
}

export function HowItWorksCard({ icon = '🎯', title = 'Cómo funciona', steps }: HowItWorksCardProps) {
  const normalizedSteps = steps.map((s, i) => {
    if (typeof s === 'string') return { number: i + 1, text: s };
    return s;
  });

  return (
    <SidebarCard icon={icon} title={title}>
      <ul className="space-y-3 text-sm text-dark-400">
        {normalizedSteps.map((step) => (
          <li key={step.number} className="flex items-start gap-2">
            <span className="text-primary-400 font-mono">{step.number}.</span>
            <span>{step.text}</span>
          </li>
        ))}
      </ul>
    </SidebarCard>
  );
}
