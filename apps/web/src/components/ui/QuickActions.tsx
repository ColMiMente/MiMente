/**
 * QuickActions Component
 * Navegación rápida reutilizable para sidebars
 */

import { SidebarCard } from './SidebarCard';
import { Button } from "./Button";


interface QuickAction {
  icon: string;
  label: string;
  href: string;
  external?: boolean;
}

interface QuickActionsProps {
  icon?: string;
  title?: string;
  actions: QuickAction[];
}

export function QuickActions({ icon = '⚡', title = 'Acciones rápidas', actions }: QuickActionsProps) {
  return (
    <SidebarCard icon={icon} title={title}>
      <div className="flex flex-col gap-3">
        {actions.map((action, i) => (
          action.external ? (
            <Button
              key={i}
              variant="secondary"
              size="lg"
              onClick={() => window.open(action.href, '_blank')}
              className="group justify-start h-14 px-4 bg-dark-800/40 hover:bg-dark-700/60 border-dark-700/30 text-dark-200 font-medium rounded-2xl transition-all active:scale-[0.98] shadow-sm"
            >
              <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-dark-900/50 mr-3 group-hover:scale-110 transition-transform">
                {action.icon}
              </span>
              <span className="flex-1 text-left text-sm tracking-tight">{action.label}</span>
              <span className="text-dark-500 group-hover:translate-x-1 transition-transform opacity-0 group-hover:opacity-100 hidden sm:inline">→</span>
            </Button>
          ) : (
            <Button
              key={i}
              variant="secondary"
              size="lg"
              className="group justify-start h-14 px-4 bg-dark-800/40 hover:bg-dark-700/60 border-dark-700/30 text-dark-200 font-medium rounded-2xl transition-all active:scale-[0.98] shadow-sm"
              asChild
            >
              <a href={action.href}>
                <span className="flex items-center w-full">
                  <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-dark-900/50 mr-3 group-hover:scale-110 transition-transform">
                    {action.icon}
                  </span>
                  <span className="flex-1 text-left text-sm tracking-tight">{action.label}</span>
                  <span className="text-dark-500 group-hover:translate-x-1 transition-transform opacity-0 group-hover:opacity-100 hidden sm:inline">→</span>
                </span>
              </a>
            </Button>
          )
        ))}
      </div>
    </SidebarCard>
  );
}
