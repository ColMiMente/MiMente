import React from "react";
import type { ProcessingJob } from "../stores/jobs.store";
import { JOB_STATUS_CONFIG } from "../jobs.config";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Progress } from "@/components/ui/Progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/Tooltip";
import { cn } from "@/lib/utils";
import { getJobEditorPath, getJobViewTransitionNames } from "../lib/jobViewTransition";
import { formatJobFailureBadgeMessage } from "../lib/formatJobProcessingError";

interface JobCardProps {
  job: ProcessingJob;
  onDelete: () => void;
  onRetry: () => void;
}

const RESEARCH_URL_PREFIX = "research://topic/";

function isResearchJob(url: string) {
  return url.startsWith(RESEARCH_URL_PREFIX);
}

function extractModelFromCurrentStep(currentStep: string | null) {
  if (!currentStep) return null;
  const match = currentStep.match(/Modelo IA:\s*(.+)$/i);
  return match?.[1]?.trim() || null;
}

export function JobCard({ job, onDelete, onRetry }: JobCardProps) {
  const statusConfig = JOB_STATUS_CONFIG[job.status];
  const isProcessing = ["pending", "downloading", "transcribing", "summarizing"].includes(job.status);
  const canEdit = job.status === "ready" || (job.status === "saved" && !!job.notion_page_id);
  const canRetry = job.status === "failed";
  const transitionNames = getJobViewTransitionNames(job.id);
  const editHref = getJobEditorPath(job.id);

  const formatDuration = (seconds?: number) => {
    if (!seconds) return "";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("es-ES", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getThumbnail = () => {
    if (job.video_thumbnail) return job.video_thumbnail;
    const match = job.url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&]+)/);
    if (match) {
      return `https://img.youtube.com/vi/${match[1]}/mqdefault.jpg`;
    }
    return null;
  };

  const thumbnail = getThumbnail();

  const statusVariant = {
    pending: "warning",
    downloading: "warning",
    transcribing: "warning",
    summarizing: "warning",
    ready: "cyan",
    saved: "success",
    failed: "destructive",
  }[job.status] as "warning" | "cyan" | "success" | "destructive";

  return (
    <Card
      variant="elevated"
      padding="sm"
      className="group animate-fade-in"
      style={{ viewTransitionName: canEdit ? transitionNames.card : "none" }}
    >
      <div className="flex flex-col md:flex-row gap-4 p-3">
        {/* Thumbnail */}
        <div
          className="relative flex-shrink-0 w-full md:w-44 h-28 md:h-24 rounded-xl overflow-hidden bg-dark-800"
          style={{ viewTransitionName: canEdit ? transitionNames.thumbnail : "none" }}
        >
          {thumbnail ? (
            <img
              src={thumbnail}
              alt={job.video_title || "Video"}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-3xl bg-gradient-to-br from-dark-700 to-dark-800">
              🎬
            </div>
          )}

          {job.video_duration && (
            <Badge variant="secondary" size="sm" className="absolute bottom-2 right-2 bg-black/80 border-0">
              {formatDuration(job.video_duration)}
            </Badge>
          )}

          {isProcessing && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center">
              <div className="text-center">
                <span className="text-2xl animate-bounce">{statusConfig.icon}</span>
                <div className="text-xs text-white mt-1 font-mono">{job.progress}%</div>
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          {/* Header */}
          <div>
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-2">
              <h3
                className="font-semibold text-dark-100 line-clamp-2 group-hover:text-primary-400 transition-colors"
                style={{ viewTransitionName: canEdit ? transitionNames.title : "none" }}
              >
                {job.video_title || "Procesando..."}
              </h3>

              <Badge variant={statusVariant} size="sm" className="shrink-0 w-fit">
                {statusConfig.icon} {statusConfig.label}
              </Badge>
            </div>

            <p className="text-sm text-dark-500 truncate mt-1">
              {isResearchJob(job.url)
                ? `Modelo IA: ${extractModelFromCurrentStep(job.current_step) || "no disponible"}`
                : job.url}
            </p>

            {job.current_step && (
              <p className={cn("text-sm mt-2 line-clamp-1", job.status === "failed" ? "text-red-400" : "text-dark-400")}>
                {job.status === "failed" ? formatJobFailureBadgeMessage(job.error_message || job.current_step) : job.current_step}
              </p>
            )}

            {isProcessing && (
              <div className="mt-3">
                <Progress value={job.progress} className="h-1.5" />
              </div>
            )}
          </div>

          {/* Footer: date + actions */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 mt-3 pt-3 border-t border-dark-800/50">
            <span className="text-xs text-dark-500">{formatDate(job.created_at)}</span>

            <div className="flex gap-2 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity duration-200">
              <TooltipProvider>
                {canEdit && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button size="sm" asChild>
                        <a href={editHref}>✏️ Editar</a>
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{job.status === "saved" ? "Editar contenido guardado" : "Editar antes de guardar"}</TooltipContent>
                  </Tooltip>
                )}

                {canRetry && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button size="sm" variant="outline" onClick={onRetry}>
                        🔄 Reintentar
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Reintentar procesamiento</TooltipContent>
                  </Tooltip>
                )}

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button size="sm" variant="ghost" onClick={onDelete}>
                      🗑️
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Eliminar</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default JobCard;
