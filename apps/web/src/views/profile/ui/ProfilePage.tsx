import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Label } from '@/components/ui/Label';
import { Skeleton } from '@/components/ui/Skeleton';

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  timezone: string;
  language: string;
  onboarding_completed: boolean;
  last_active_at: string | null;
  created_at: string;
}

interface NotionStatus {
  connected: boolean;
  status?: string;
  databaseTitle?: string;
  lastSynced?: string;
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [notion, setNotion] = useState<NotionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState('');
  const [timezone, setTimezone] = useState('');
  const [language, setLanguage] = useState('');
  const [dirty, setDirty] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, []);

  async function fetchProfile() {
    try {
      const res = await apiFetch('/me');
      const data = await res.json();
      if (data.profile) {
        setProfile(data.profile);
        setFullName(data.profile.full_name || '');
        setTimezone(data.profile.timezone || 'UTC');
        setLanguage(data.profile.language || 'es');
      }
      if (data.integrations?.notion) {
        setNotion(data.integrations.notion);
      }
    } catch {
      // redirect handled by apiFetch on 401
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await apiFetch('/me', {
        method: 'PUT',
        body: JSON.stringify({ full_name: fullName, timezone, language }),
      });
      const data = await res.json();
      if (data.success) {
        setProfile(data.profile);
        setDirty(false);
      }
    } catch {
      // handle errors
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    if (deleteInput !== 'DELETE') return;
    setDeleting(true);
    try {
      const res = await apiFetch('/account', { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        window.location.href = '/login';
      }
    } catch {
      setDeleting(false);
    }
  }

  function handleFieldChange(setter: (v: string) => void, value: string) {
    setter(value);
    setDirty(true);
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className="space-y-4 md:space-y-6">
      <Card variant="default">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="text-xl">👤</span>
            Perfil
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 md:space-y-5">
          <div className="flex items-center gap-3 md:gap-4 p-3 md:p-4 rounded-xl bg-dark-800/50 border border-dark-700">
            <div className="w-12 h-12 md:w-16 md:h-16 rounded-full bg-primary-500/20 border border-primary-500/30 flex items-center justify-center text-xl md:text-2xl">
              {profile.full_name?.charAt(0)?.toUpperCase() || profile.email?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div>
              <p className="text-lg font-medium text-dark-100">{profile.full_name || 'Sin nombre'}</p>
              <p className="text-sm text-dark-400">{profile.email}</p>
              <p className="text-xs text-dark-500">
                Miembro desde {new Date(profile.created_at).toLocaleDateString()}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label>Nombre completo</Label>
              <Input
                value={fullName}
                onChange={e => handleFieldChange(setFullName, e.target.value)}
                placeholder="Tu nombre"
              />
            </div>

            <div className="space-y-2">
              <Label>Zona horaria</Label>
              <Input
                value={timezone}
                onChange={e => handleFieldChange(setTimezone, e.target.value)}
                placeholder="UTC"
              />
            </div>

            <div className="space-y-2">
              <Label>Idioma</Label>
              <Input
                value={language}
                onChange={e => handleFieldChange(setLanguage, e.target.value)}
                placeholder="es"
              />
            </div>
          </div>

          {dirty && (
            <Button onClick={handleSave} loading={saving}>
              Guardar cambios
            </Button>
          )}
        </CardContent>
      </Card>

      <Card variant="default">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="text-xl">🔗</span>
            Integraciones
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 rounded-xl bg-dark-800/50 border border-dark-700">
            <div className="flex items-center gap-3">
              <span className="text-xl">📝</span>
              <div>
                <p className="font-medium text-dark-100">Notion</p>
                {notion?.connected ? (
                  <p className="text-sm text-dark-400">
                    {notion.databaseTitle || 'Conectado'}
                  </p>
                ) : (
                  <p className="text-sm text-dark-500">No conectado</p>
                )}
              </div>
            </div>
            <Badge variant={notion?.connected ? 'success' : 'secondary'} size="sm">
              {notion?.connected ? 'Activo' : 'Inactivo'}
            </Badge>
          </div>
          {!notion?.connected && (
            <p className="text-sm text-dark-500 mt-3">
              Conecta tu espacio de Notion en <a href="/settings" className="text-primary-400 hover:underline">Configuración</a>.
            </p>
          )}
        </CardContent>
      </Card>

      <Card variant="default" className="border-red-500/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-400">
            <span className="text-xl">⚠️</span>
            Zona de peligro
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!showDeleteConfirm ? (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
              <div>
                <p className="text-dark-200">Eliminar cuenta</p>
                <p className="text-sm text-dark-500">Elimina permanentemente tu cuenta y todos tus datos.</p>
              </div>
              <Button variant="destructive" size="sm" className="w-full sm:w-auto" onClick={() => setShowDeleteConfirm(true)}>
                Eliminar cuenta
              </Button>
            </div>
          ) : (
            <div className="space-y-3 md:space-y-4 p-3 md:p-4 rounded-xl bg-red-500/5 border border-red-500/20">
              <p className="text-sm text-red-300">
                Esta acción <strong>no se puede deshacer</strong>. Todos tus datos, trabajos, contenido indexado e integraciones serán eliminados permanentemente.
              </p>
              <div className="space-y-2">
                <Label variant="error">Escribe DELETE para confirmar</Label>
                <Input
                  variant="error"
                  value={deleteInput}
                  onChange={e => setDeleteInput(e.target.value)}
                  placeholder="DELETE"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Button variant="ghost" onClick={() => { setShowDeleteConfirm(false); setDeleteInput(''); }}>
                  Cancelar
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeleteAccount}
                  loading={deleting}
                  disabled={deleteInput !== 'DELETE'}
                >
                  Eliminar mi cuenta
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
