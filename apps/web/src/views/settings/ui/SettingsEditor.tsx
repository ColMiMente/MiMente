import { useState, useEffect } from "react";
import type { AppSetting } from "@/types";
import { apiFetch } from "@/lib/api-client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { Textarea } from "@/components/ui/Textarea";
import { cn } from "@/lib/utils";

export default function SettingsEditor() {
  const [settings, setSettings] = useState<AppSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/settings');
      const data = await res.json();
      if (data.success) {
        setSettings(data.settings);
      }
    } catch (e) {
      console.error("Error fetching settings", e);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (key: string, newValue: any) => {
    setSaving(key);
    try {
      const res = await apiFetch(`/settings/${key}`, {
        method: "PUT",
        body: JSON.stringify({ value: newValue }),
      });
      const data = await res.json();
      if (data.success) {
        setSettings((prev: AppSetting[]) =>
          prev.map((s: AppSetting) => (s.key === key ? { ...s, value: newValue } : s)),
        );
      }
    } catch (e) {
      console.error(`Error updating ${key}`, e);
    } finally {
      setSaving(null);
    }
  };

  const excludedKeys = ['ai.free.daily_limit', 'ai.provider.mode', 'ai.summary.gem_instruction', 'ai.summary.provider', 'ai.summary.model', 'ai.default_model', 'ai.default_temperature'];

  const groupedSettings = settings.reduce(
    (acc: Record<string, AppSetting[]>, setting: AppSetting) => {
      const cat = setting.category || "general";
      if (cat === "debug") return acc;
      if (excludedKeys.includes(setting.key)) return acc;
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(setting);
      return acc;
    },
    {} as Record<string, AppSetting[]>,
  );

  if (loading) {
    return (
      <div className="space-y-6 md:space-y-8">
        <Skeleton className="h-10 w-64" />
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-32" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  const categories = Object.entries(groupedSettings);

  return (
    <div className="space-y-6 md:space-y-8">
      {categories.map(([category, items], index) => (
        <div key={category}>
          {index > 0 && (
            <div className="flex items-center gap-4 my-8">
              <div className="flex-1 h-px bg-gradient-to-r from-transparent via-dark-600 to-transparent" />
              <div className="flex-1 h-px bg-gradient-to-r from-transparent via-dark-600 to-transparent" />
            </div>
          )}
          <Card
            variant="default"
            className="animate-fade-in"
            style={{ animationDelay: `${index * 100}ms` }}
          >
            <CardHeader>
              <CardTitle className="flex items-center gap-2 capitalize">
                <CategoryIcon category={category} />
                {categoryLabels[category] || category}
                <Badge variant="secondary" size="sm">
                  {items.length}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 md:p-6 space-y-4 md:space-y-6">
              {items
                .sort((a: AppSetting, b: AppSetting) => a.key.localeCompare(b.key))
                .map((setting: AppSetting) => (
                  <SettingItem
                    key={setting.key}
                    setting={setting}
                    onSave={(val: any) => handleUpdate(setting.key, val)}
                    isSaving={saving === setting.key}
                  />
                ))}
            </CardContent>
          </Card>
        </div>
      ))}
    </div>
  );
}

function CategoryIcon({ category }: { category: string }) {
  const icons: Record<string, string> = {
    general: "⚙️",
    search: "🔍",
    ai: "🤖",
    notion: "📝",
    indexing: "📊",
  };
  return <span className="text-xl">{icons[category] || "📋"}</span>;
}

const categoryLabels: Record<string, string> = {
  general: "General",
  search: "Búsqueda",
  ai: "Inteligencia Artificial",
  notion: "Notion",
  indexing: "Indexación",
};

function SettingItem({
  setting,
  onSave,
  isSaving,
}: {
  setting: AppSetting;
  onSave: (val: any) => void;
  isSaving: boolean;
}) {
  const [localValue, setLocalValue] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'text' | 'json'>('text');

  useEffect(() => {
    const isJson = setting.value !== null && typeof setting.value === 'object';
    const initialMode = isJson ? 'json' : 'text';
    setMode(initialMode);
    setLocalValue(isJson ? JSON.stringify(setting.value, null, 2) : String(setting.value ?? ''));
    setIsDirty(false);
    setError(null);
  }, [setting.value]);

  const handleSave = () => {
    try {
      let valueToSave: any = localValue;
      if (mode === 'json') {
        valueToSave = JSON.parse(localValue);
      }
      onSave(valueToSave);
      setIsDirty(false);
      setError(null);
    } catch (e) {
      setError("Formato JSON inválido");
    }
  };

  const handleChange = (value: string) => {
    setLocalValue(value);
    setIsDirty(true);
    setError(null);
  };

  return (
    <div className={cn("border-b border-dark-700/50 pb-4 last:border-0 last:pb-0", "transition-colors duration-200")}>
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-dark-200">{setting.description || setting.key}</p>
            {isSaving && (
              <Badge variant="warning" size="sm" className="animate-pulse">
                Guardando...
              </Badge>
            )}
            {isDirty && !isSaving && (
              <Badge variant="secondary" size="sm">
                Sin guardar
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2 mt-1">
            <code className="font-mono text-xs text-dark-500">
              {setting.key}
            </code>
            <Badge variant="outline" size="sm" className="opacity-40">
              {mode.toUpperCase()}
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex gap-3 flex-col sm:flex-row">
        <Textarea
          className={cn("font-mono text-sm flex-1 min-h-[80px]", error && "border-red-500/50 focus:border-red-500")}
          value={localValue}
          onChange={e => handleChange(e.target.value)}
          rows={Math.min(8, Math.max(2, localValue.split("\n").length))}
          spellCheck={false}
        />
        <Button
          onClick={handleSave}
          disabled={!isDirty || isSaving}
          variant={isDirty ? "default" : "secondary"}
          className="self-start whitespace-nowrap"
        >
          {isSaving ? (
            <>
              <svg className="w-4 h-4 animate-spin mr-2" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              Guardando
            </>
          ) : (
            "Guardar"
          )}
        </Button>
      </div>

      {error && (
        <p className="text-red-400 text-sm mt-2 flex items-center gap-1">
          <span>⚠️</span> {error}
        </p>
      )}
    </div>
  );
}
