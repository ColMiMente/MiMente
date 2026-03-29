import { useState, useEffect } from "react";
import { API_URL } from "../lib/config";
import { apiFetch } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Card, CardHeader, CardTitle, CardContent } from "./ui/Card";
import { Button } from "./ui/Button";
import { Badge } from "./ui/Badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/Tooltip";

interface ServiceStatus {
  name: string;
  status: "online" | "offline" | "pending";
  details?: string;
  icon?: string;
}

export function StatusIndicator() {
  const [services, setServices] = useState<ServiceStatus[]>([
    { name: "API", status: "pending", icon: "🔌" },
    { name: "Worker", status: "pending", icon: "⚙️" },
    { name: "Notion", status: "pending", icon: "📝" },
    { name: "Supabase", status: "pending", icon: "🗄️" },
  ]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  async function checkHealth() {
    setIsLoading(true);
    try {
      const [healthResponse, notionResponse] = await Promise.all([
        fetch(`${API_URL}/health`),
        apiFetch('/integrations/notion'),
      ]);

      const healthData = await healthResponse.json();

      let notionData: { connected?: boolean; databaseTitle?: string } = {};
      try {
        notionData = await notionResponse.json();
      } catch {
        notionData = {};
      }

      setServices([
        {
          name: "API",
          status: healthResponse.ok ? "online" : "offline",
          details: "Orquestador",
          icon: "🔌",
        },
        {
          name: "Worker",
          status: healthData.services?.worker?.status === "ok" ? "online" : "offline",
          details: healthData.services?.worker?.whisper_model || "Python",
          icon: "⚙️",
        },
        {
          name: "Notion",
          status: notionData.connected ? "online" : "offline",
          details: notionData.databaseTitle || "No conectado",
          icon: "📝",
        },
        {
          name: "Supabase",
          status: healthData.services?.supabase?.status === "connected" ? "online" : "offline",
          details: "DB & Auth",
          icon: "🗄️",
        },
      ]);
      setLastCheck(new Date());
    } catch (error) {
      setServices(prev => prev.map(s => ({ ...s, status: "offline" as const })));
    } finally {
      setIsLoading(false);
    }
  }

  const onlineCount = services.filter(s => s.status === "online").length;
  const allOnline = onlineCount === services.length;

  return (
    <Card variant="glow" className="animate-fade-in border-primary-500/10 shadow-glow/5">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xs font-bold text-dark-400 uppercase tracking-[0.2em] flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className={cn(
                "animate-ping absolute inline-flex h-full w-full rounded-full opacity-75",
                allOnline ? "bg-emerald-400" : "bg-primary-400"
              )}></span>
              <span className={cn(
                "relative inline-flex rounded-full h-2 w-2",
                allOnline ? "bg-emerald-500" : "bg-primary-500"
              )}></span>
            </span>
            Estado del Sistema
          </CardTitle>
          <div className="flex items-center gap-3">
            <Badge
              variant={allOnline ? "success" : onlineCount > 0 ? "warning" : "destructive"}
              size="sm"
              className="font-bold uppercase tracking-wider bg-opacity-10 backdrop-blur-md border-opacity-20 select-none shadow-sm"
            >
              {onlineCount}/{services.length}
            </Badge>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={checkHealth}
                    disabled={isLoading}
                    className="h-9 w-9 rounded-xl bg-dark-800/30 hover:bg-dark-700/50 transition-all active:scale-90"
                  >
                    <svg
                      className={cn("w-4 h-4 text-dark-300", isLoading && "animate-spin")}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                      />
                    </svg>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left" className="bg-dark-900 border-dark-800 text-dark-100">
                  <p>Actualizar estado</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        <div className="grid grid-cols-1 gap-2">
          {services.map((service, index) => (
            <div
              key={service.name}
              className={cn(
                "flex items-center justify-between px-3 py-2.5 rounded-xl transition-all",
                "bg-dark-800/20 border border-transparent hover:border-dark-700/30 hover:bg-dark-800/40",
                "group animate-fade-in",
              )}
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <div className="flex items-center gap-3">
                <div className="relative">
                  <span className="text-xl group-hover:scale-110 transition-transform block">{service.icon}</span>
                  <div
                    className={cn(
                      "absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-dark-900",
                      service.status === "online" && "bg-emerald-500",
                      service.status === "offline" && "bg-red-500",
                      service.status === "pending" && "bg-amber-500 animate-pulse",
                    )}
                  />
                </div>
                <div className="flex flex-col">
                  <span className="text-dark-100 font-semibold text-sm leading-tight">{service.name}</span>
                  {service.details && (
                    <span className="text-dark-500 text-[10px] uppercase tracking-wider font-medium truncate max-w-[120px]">
                      {service.details}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center">
                <div className={cn(
                  "flex items-center justify-center w-7 h-7 rounded-lg transition-all",
                  service.status === "online" ? "bg-emerald-500/10" : service.status === "offline" ? "bg-red-500/10" : "bg-amber-500/10"
                )}>
                  <span
                    className={cn(
                      "text-sm font-bold",
                      service.status === "online" && "text-emerald-400",
                      service.status === "offline" && "text-red-400",
                      service.status === "pending" && "text-amber-400",
                    )}
                  >
                    {service.status === "online" ? "✓" : service.status === "offline" ? "✕" : "..."}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {lastCheck && (
          <div className="mt-4 pt-3 border-t border-dark-800/30 flex items-center justify-center gap-2">
            <span className="w-1 h-1 rounded-full bg-dark-600"></span>
            <p className="text-[10px] text-dark-500 font-medium uppercase tracking-widest">
              Última comprobación: {lastCheck.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </p>
            <span className="w-1 h-1 rounded-full bg-dark-600"></span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
