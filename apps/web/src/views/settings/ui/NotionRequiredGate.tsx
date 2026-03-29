import { useEffect, useState } from 'react';
import { useAuth } from '@views/auth';
import { apiFetch } from '@/lib/api-client';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import NotionIntegration from './NotionIntegration';

export function NotionRequiredGate() {
  const [open, setOpen] = useState(false);
  const { isAuthenticated, isLoading } = useAuth();
  const isJobEditorRoute = typeof window !== 'undefined' && /^\/jobs\/.+/.test(window.location.pathname);

  useEffect(() => {
    if (isLoading || !isAuthenticated) {
      return;
    }

    let cancelled = false;

    const fetchNotionStatus = async () => {
      try {
        const response = await apiFetch('/integrations/notion');
        const data = await response.json();

        if (!cancelled) {
          setOpen(!Boolean(data.connected) && !isJobEditorRoute);
        }
      } catch {
        if (!cancelled) {
          setOpen(!isJobEditorRoute);
        }
      }
    };

    fetchNotionStatus();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, isLoading, isJobEditorRoute]);

  return (
    <Dialog open={open} onOpenChange={() => undefined}>
      <DialogContent
        showCloseButton={false}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        className="w-[calc(100vw-1.5rem)] max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>Connect Notion to Continue</DialogTitle>
          <DialogDescription>
            Your account needs a personal Notion integration and database to use this app.
          </DialogDescription>
        </DialogHeader>

        <NotionIntegration mode="required" onConnectionChange={(connected) => setOpen(!connected)} />
      </DialogContent>
    </Dialog>
  );
}
