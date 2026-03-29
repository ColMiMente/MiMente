import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Label } from '@/components/ui/Label';

interface IntegrationStatus {
  connected: boolean;
  status?: string;
  lastSynced?: string;
  databaseTitle?: string;
}

type ViewState = 'loading' | 'connected' | 'disconnected' | 'connecting';

interface NotionIntegrationProps {
  mode?: 'default' | 'required';
  onConnectionChange?: (connected: boolean) => void;
}

export default function NotionIntegration({ mode = 'default', onConnectionChange }: NotionIntegrationProps) {
  const [viewState, setViewState] = useState<ViewState>('loading');
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [databaseId, setDatabaseId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; databaseTitle?: string } | null>(null);
  const isRequiredMode = mode === 'required';

  useEffect(() => {
    fetchStatus();
  }, []);

  async function fetchStatus() {
    try {
      const res = await apiFetch('/integrations/notion');
      const data = await res.json();
      setStatus(data);
      setViewState(data.connected ? 'connected' : 'disconnected');
      onConnectionChange?.(Boolean(data.connected));
    } catch {
      setViewState('disconnected');
      onConnectionChange?.(false);
    }
  }

  async function handleTest() {
    if (!apiKey.trim() || !databaseId.trim()) {
      setError('Ambos campos son obligatorios');
      return;
    }
    setTesting(true);
    setError(null);
    setTestResult(null);
    try {
      const res = await apiFetch('/integrations/notion/test', {
        method: 'POST',
        body: JSON.stringify({ apiKey: apiKey.trim(), databaseId: databaseId.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setTestResult({ success: true, databaseTitle: data.databaseTitle });
      } else {
        setError(data.error || 'Error en la prueba de conexión');
      }
    } catch {
      setError('Error al probar la conexión');
    } finally {
      setTesting(false);
    }
  }

  async function handleConnect() {
    if (!apiKey.trim() || !databaseId.trim()) {
      setError('Ambos campos son obligatorios');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch('/integrations/notion', {
        method: 'POST',
        body: JSON.stringify({ apiKey: apiKey.trim(), databaseId: databaseId.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setApiKey('');
        setDatabaseId('');
        setTestResult(null);
        await fetchStatus();
      } else {
        setError(data.error || 'Error al conectar');
      }
    } catch {
      setError('Error al guardar la integración');
    } finally {
      setSaving(false);
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    setError(null);
    try {
      await apiFetch('/integrations/notion', { method: 'DELETE' });
      setStatus(null);
      setViewState('disconnected');
    } catch {
      setError('Error al desconectar');
    } finally {
      setDisconnecting(false);
    }
  }

  if (viewState === 'loading') {
    return (
      <Card variant="default">
        <CardContent className="py-8 text-center">
          <div className="animate-pulse text-dark-400">Cargando estado de integración...</div>
        </CardContent>
      </Card>
    );
  }

  if (viewState === 'connected' && status) {
    return (
      <Card variant="default">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="text-xl">📝</span>
            Integración con Notion
            <Badge variant="success" size="sm">Conectado</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-3 md:p-4 rounded-xl bg-dark-800/50 border border-dark-700">
            <div>
              {status.databaseTitle && (
                <p className="text-dark-100 font-medium">{status.databaseTitle}</p>
              )}
              <p className="text-sm text-dark-400">
                Estado: <span className="text-emerald-400">{status.status}</span>
              </p>
              {status.lastSynced && (
                <p className="text-sm text-dark-500">
                  Última sincronización: {new Date(status.lastSynced).toLocaleString('es-ES')}
                </p>
              )}
            </div>
            {!isRequiredMode && (
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDisconnect}
                loading={disconnecting}
              >
                Desconectar
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="default">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="text-xl">📝</span>
          Integración con Notion
          <Badge variant="secondary" size="sm">No conectado</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 md:p-6 space-y-5">
        <p className="text-sm text-dark-400">
          {isRequiredMode
            ? 'Para continuar, conecta tu espacio de trabajo de Notion. Esta aplicación guarda y sincroniza tu contenido en tu propia base de datos de Notion.'
            : 'Conecta tu espacio de trabajo de Notion para guardar y sincronizar contenido directamente desde Mi Mente Online.'}
        </p>

        {isRequiredMode && (
          <div className="rounded-xl border border-dark-700 bg-dark-800/30 p-3 space-y-2">
            <p className="text-sm text-dark-200 font-medium">Cómo obtener tus credenciales</p>
            <ol className="text-xs text-dark-400 list-decimal list-inside space-y-1">
              <li>Crea una integración interna en las integraciones de Notion.</li>
              <li>Copia el Secreto de Integración Interna (empieza con <span className="text-dark-300">ntn_</span>).</li>
              <li>Comparte tu base de datos objetivo con esa integración usando Añadir conexiones.</li>
              <li>Copia el ID de la base de datos de la URL de la base de datos.</li>
            </ol>
            <a
              href="https://www.notion.so/my-integrations"
              target="_blank"
              rel="noreferrer"
              className="text-xs text-primary-300 hover:text-primary-200 underline"
            >
              Abrir integraciones de Notion
            </a>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Clave API de Notion</Label>
            <Input
              type="password"
              placeholder="ntn_..."
              value={apiKey}
              onChange={e => { setApiKey(e.target.value); setError(null); setTestResult(null); }}
            />
          </div>

          <div className="space-y-2">
            <Label>ID de Base de Datos</Label>
            <Input
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              value={databaseId}
              onChange={e => { setDatabaseId(e.target.value); setError(null); setTestResult(null); }}
            />
            <p className="text-xs text-dark-500">
              Se encuentra en la URL de tu base de datos de Notion después del nombre del espacio de trabajo.
            </p>
          </div>
        </div>

        {testResult?.success && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            <span>✅</span>
            <span className="text-sm text-emerald-400">
              Conectado a "{testResult.databaseTitle}"
            </span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20">
            <span>⚠️</span>
            <span className="text-sm text-red-400">{error}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            variant="outline"
            onClick={handleTest}
            loading={testing}
            disabled={!apiKey.trim() || !databaseId.trim()}
          >
            Probar Conexión
          </Button>
          <Button
            onClick={handleConnect}
            loading={saving}
            disabled={!apiKey.trim() || !databaseId.trim()}
          >
            Conectar Notion
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
