import { useState, useEffect, useCallback } from 'react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SelectSeparator,
} from '@/components/ui/Select';
import { apiFetch } from '@/lib/api-client';

interface GeminiModel {
  id: string;
  label: string;
  tier: 'free' | 'paid';
}

interface GeminiStatus {
  connected: boolean;
  hasPreviousKey?: boolean;
  status?: string;
  model?: string;
  modelLabel?: string;
}

interface FreeQuotaStatus {
  used: number;
  remaining: number;
  limit: number;
  resetAt: string;
  enforced: boolean;
}

type ProviderMode = 'free' | 'gemini';

export function AiProviderCard() {
  const [mode, setMode] = useState<ProviderMode>('free');
  const [status, setStatus] = useState<GeminiStatus>({ connected: false });
  const [models, setModels] = useState<GeminiModel[]>([]);
  const [apiKey, setApiKey] = useState('');
  const [selectedModel, setSelectedModel] = useState('gemini-2.0-flash');
  const [quota, setQuota] = useState<FreeQuotaStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isTesting, setIsTesting] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showKeyInput, setShowKeyInput] = useState(false);

  const notifyProviderUpdate = useCallback(() => {
    window.dispatchEvent(new CustomEvent('ai-provider-updated'));
  }, []);

  const saveProviderMode = useCallback(async (nextMode: ProviderMode) => {
    await apiFetch('/settings/ai.provider.mode', {
      method: 'PUT',
      body: JSON.stringify({ value: nextMode }),
    });
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      const [statusRes, modelsRes, quotaRes, settingsRes] = await Promise.all([
        apiFetch('/integrations/gemini'),
        apiFetch('/integrations/gemini/models'),
        apiFetch('/ai/free-quota'),
        apiFetch('/settings'),
      ]);
      const statusData = await statusRes.json();
      const modelsData = await modelsRes.json();
      const quotaData = await quotaRes.json();
      const settingsData = await settingsRes.json();

      setStatus(statusData);
      if (modelsData.models) setModels(modelsData.models);

      const quotaStatus = quotaData?.quota;
      if (quotaStatus) {
        setQuota(quotaStatus);
      }

      const providerSetting = settingsData?.settings?.find((item: { key: string; value: string }) => item.key === 'ai.provider.mode')?.value;
      const normalizedMode: ProviderMode = providerSetting === 'gemini' || providerSetting === 'free'
        ? providerSetting
        : statusData.connected ? 'gemini' : 'free';

      setMode(normalizedMode);
      if (statusData.model) {
        setSelectedModel(statusData.model);
      }
    } catch {
      setError('Error cargando configuración');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleTestKey = async () => {
    if (!apiKey.trim()) return;
    setIsTesting(true);
    setError(null);
    try {
      const res = await apiFetch('/integrations/gemini/test', {
        method: 'POST',
        body: JSON.stringify({ apiKey }),
      });
      const data = await res.json();
      if (data.success) {
        handleConnect();
      } else {
        setError(data.error || 'API key inválida');
        setIsTesting(false);
      }
    } catch {
      setError('Error validando la API key');
      setIsTesting(false);
    }
  };

  const handleConnect = async () => {
    setIsConnecting(true);
    setError(null);
    try {
      const res = await apiFetch('/integrations/gemini', {
        method: 'POST',
        body: JSON.stringify({ apiKey, model: selectedModel }),
      });
      const data = await res.json();
      if (data.success) {
        await saveProviderMode('gemini');
        setMode('gemini');
        setShowKeyInput(false);
        setApiKey('');
        await fetchStatus();
        notifyProviderUpdate();
      } else {
        setError(data.error || 'Error al conectar');
      }
    } catch {
      setError('Error al conectar con Gemini');
    } finally {
      setIsConnecting(false);
      setIsTesting(false);
    }
  };

  const handleDisconnect = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await apiFetch('/integrations/gemini', { method: 'DELETE' });
      await saveProviderMode('free');
      setMode('free');
      setShowKeyInput(false);
      setApiKey('');
      await fetchStatus();
      notifyProviderUpdate();
    } catch {
      setError('Error al desconectar');
      setIsLoading(false);
    }
  };

  const handleReactivate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/integrations/gemini/reactivate', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        await saveProviderMode('gemini');
        setMode('gemini');
        await fetchStatus();
        notifyProviderUpdate();
      } else {
        setError(data.error || 'Error al reactivar');
        setShowKeyInput(true);
      }
    } catch {
      setError('Error al reactivar la conexión');
      setShowKeyInput(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleModelChange = async (model: string) => {
    setSelectedModel(model);
    if (!status.connected) return;

    const modelInfo = models.find(m => m.id === model);
    setStatus(prev => ({ ...prev, model, modelLabel: modelInfo?.label || model }));

    try {
      const res = await apiFetch('/integrations/gemini', {
        method: 'PUT',
        body: JSON.stringify({ model }),
      });
      const data = await res.json();
      if (!data.success) setError('Error actualizando modelo');
    } catch {
      setError('Error actualizando modelo');
    }
  };

  const handleModeSwitch = (newMode: ProviderMode) => {
    const switchMode = async () => {
      setError(null);

      if (newMode === 'free') {
        setMode('free');
        setShowKeyInput(false);
        await saveProviderMode('free');
        notifyProviderUpdate();
        return;
      }

      if (status.connected) {
        setMode('gemini');
        await saveProviderMode('gemini');
        notifyProviderUpdate();
        return;
      }

      setMode('gemini');
      if (status.hasPreviousKey) {
        await handleReactivate();
        return;
      }

      setShowKeyInput(true);
    };

    switchMode().catch(() => {
      setError('Error cambiando proveedor');
      setMode(status.connected ? 'gemini' : 'free');
    });
  };

    const resetText = quota?.resetAt
      ? new Date(quota.resetAt).toLocaleString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
        })
      : null;

    const quotaTone = !quota
      ? 'text-dark-300'
      : quota.remaining === 0
        ? 'text-red-400'
        : quota.remaining <= Math.max(1, Math.floor(quota.limit * 0.2))
          ? 'text-amber-400'
          : 'text-emerald-400';

    const freeUsageProgress = quota && quota.limit > 0
      ? Math.min(100, Math.round((quota.used / quota.limit) * 100))
      : 0;

    if (isLoading) {
      return (
        <Card className="p-4 lg:p-6 bg-dark-900/60 border-dark-800">
          <div className="flex items-center gap-3">
            <Spinner size="sm" />
            <span className="text-sm text-dark-400">Cargando configuración IA...</span>
          </div>
        </Card>
      );
    }

    const freeModels = models.filter(m => m.tier === 'free');
    const paidModels = models.filter(m => m.tier === 'paid');

    return (
      <Card className="p-4 lg:p-6 bg-dark-900/60 border-dark-800 space-y-4 lg:space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base lg:text-lg font-bold text-dark-100 flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-primary-500/10 flex items-center justify-center text-primary-400">🤖</span>
            Proveedor de IA
          </h3>
          {status.connected && (
            <span className="text-xs font-medium px-2 py-1 bg-emerald-500/20 text-emerald-400 rounded-full">
              Gemini listo
            </span>
          )}
        </div>

        {mode === 'free' && (
          <div className="rounded-xl border border-dark-700 bg-dark-800/40 p-3 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs uppercase tracking-wider text-dark-500 font-bold">Cuota gratuita diaria</span>
              <span className={`text-sm font-black ${quotaTone}`}>
                {quota ? `${quota.remaining}/${quota.limit}` : 'No disponible'}
              </span>
            </div>
            {quota && (
              <>
                <div className="h-2 rounded-full bg-dark-700 overflow-hidden">
                  <div
                    className={`h-full transition-all ${quota.remaining === 0 ? 'bg-red-500' : 'bg-primary-500'}`}
                    style={{ width: `${freeUsageProgress}%` }}
                  />
                </div>
                <p className="text-[11px] text-dark-500">
                  Usadas: {quota.used} • Reset: {resetText}
                </p>
                {!quota.enforced && (
                  <p className="text-[11px] text-amber-400">
                    La cuota no esta activa en este entorno (migracion pendiente).
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {mode === 'gemini' && (
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3">
            <p className="text-xs uppercase tracking-wider text-emerald-300 font-bold">Gemini activo</p>
            <p className="text-[11px] text-emerald-200/80 mt-1">
              Este modo usa tu API key de Google Gemini y no aplica la cuota gratuita diaria.
            </p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 lg:gap-3">
          <button
            onClick={() => handleModeSwitch('free')}
            className={`p-3 lg:p-4 rounded-xl border text-left transition-all ${
              mode === 'free'
                ? 'border-primary-500/50 bg-primary-500/10 ring-1 ring-primary-500/30'
                : 'border-dark-700 bg-dark-800/30 hover:border-dark-600'
            }`}
          >
            <div className="text-lg mb-1">🆓</div>
            <div className="font-semibold text-sm text-dark-100">Gratuito</div>
            <div className="text-xs text-dark-500 mt-1">Groq + Cerebras</div>
          </button>

          <button
            onClick={() => handleModeSwitch('gemini')}
            className={`p-3 lg:p-4 rounded-xl border text-left transition-all ${
              mode === 'gemini'
                ? 'border-primary-500/50 bg-primary-500/10 ring-1 ring-primary-500/30'
                : 'border-dark-700 bg-dark-800/30 hover:border-dark-600'
            }`}
          >
            <div className="text-lg mb-1">✨</div>
            <div className="font-semibold text-sm text-dark-100">Google Gemini</div>
            <div className="text-xs text-dark-500 mt-1">Tu propia API key</div>
          </button>
        </div>

        {mode === 'gemini' && showKeyInput && !status.connected && (
          <div className="space-y-3 animate-in fade-in slide-in-from-top-2">
            <div>
              <label className="text-sm font-medium text-dark-200 mb-1.5 block">API Key de Google AI</label>
              <div className="flex gap-2">
                <Input
                  type="password"
                  placeholder="AIzaSy..."
                  value={apiKey}
                  onChange={(e) => { setApiKey(e.target.value); setError(null); }}
                  className="flex-1"
                />
                <Button
                  onClick={handleTestKey}
                  disabled={!apiKey.trim() || isTesting || isConnecting}
                  className="shrink-0"
                >
                  {isTesting || isConnecting ? <Spinner size="sm" variant="white" /> : 'Conectar'}
                </Button>
              </div>
              <p className="text-xs text-dark-500 mt-1.5">
                Obtén tu key en{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-400 hover:underline"
                >
                  aistudio.google.com
                </a>
              </p>
            </div>
          </div>
        )}

        {mode === 'gemini' && status.connected && (
          <div className="space-y-3 animate-in fade-in slide-in-from-top-2">
            <div>
              <label className="text-sm font-medium text-dark-200 mb-1.5 block">Modelo de Gemini</label>
              <Select value={selectedModel} onValueChange={handleModelChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona un modelo" />
                </SelectTrigger>
                <SelectContent>
                  {freeModels.length > 0 && (
                    <>
                      <div className="px-3 py-1.5 text-xs font-semibold text-dark-500 uppercase tracking-wider">
                        🆓 Gratuitos
                      </div>
                      {freeModels.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </>
                  )}
                  {paidModels.length > 0 && (
                    <>
                      <SelectSeparator />
                      <div className="px-3 py-1.5 text-xs font-semibold text-dark-500 uppercase tracking-wider">
                        💎 De pago
                      </div>
                      {paidModels.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.label}
                        </SelectItem>
                      ))}
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-dark-500">
                Los resúmenes se generarán con <span className="text-primary-400">{status.modelLabel || selectedModel}</span>
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDisconnect}
                className="text-red-400 hover:text-red-300 text-xs"
              >
                Desconectar
              </Button>
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
            {error}
          </div>
        )}

        {mode === 'free' && (
          <p className="text-xs text-dark-500">
            Se usarán proveedores gratuitos (Groq, Cerebras) en rotación automática para generar resúmenes.
          </p>
        )}
      </Card>
    );
  }
