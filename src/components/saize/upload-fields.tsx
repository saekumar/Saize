"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useClerk } from "@clerk/nextjs";
import { PlusIcon, UploadIcon, XIcon } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { formatSeconds } from "@/components/saize/format";
import { FileProblem, fileUrl, uploadClip, uploadImage } from "@/components/saize/uploads";
import { clipTypes, imageTypes, MAX_CLIP_SECONDS, MAX_REFERENCES, type Clip } from "@/lib/generation/request";
import { cn } from "@/lib/utils";

/** Runs one upload at a time. Files go into the workspace's storage, so it needs one first. */
function useUpload(onError: (message: string | undefined) => void) {
  const { orgId, isSignedIn } = useAuth();
  const { openSignIn } = useClerk();
  const router = useRouter();
  const [uploading, setUploading] = useState(false);

  /** Call before opening the file picker. */
  function ready() {
    if (!isSignedIn) openSignIn();
    else if (!orgId) router.push("/workspace");
    return Boolean(orgId);
  }

  async function run(work: (orgId: string) => Promise<void>) {
    if (!orgId) return;
    onError(undefined);
    setUploading(true);
    try {
      await work(orgId);
    } catch (error) {
      if (!(error instanceof FileProblem)) console.error("Upload failed", error);
      onError(error instanceof FileProblem ? error.message : "The upload failed. Check your connection and try again.");
    } finally {
      setUploading(false);
    }
  }
  return { ready, run, uploading };
}

/** A dashed drop target that opens the file picker. */
function Dropzone({
  accept,
  label,
  multiple,
  disabled,
  ready,
  onFiles,
  className,
  children,
}: {
  accept: string;
  label: string;
  multiple?: boolean;
  disabled?: boolean;
  ready: () => boolean;
  onFiles: (files: File[]) => void;
  className?: string;
  children: React.ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-label={label}
        onClick={() => ready() && input.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (ready()) onFiles([...event.dataTransfer.files]);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#3a3a40] transition-colors outline-none hover:border-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          over && "border-brand bg-brand/5",
          className,
        )}
      >
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(event) => {
          onFiles([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
    </>
  );
}

function RemoveButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-black/70 text-foreground outline-none hover:bg-black/90 focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <XIcon className="size-3" aria-hidden />
      <span className="sr-only">{label}</span>
    </button>
  );
}

const imageAccept = Object.keys(imageTypes).join(",");

/** An optional start or end frame. */
export function FrameSlot({
  label,
  path,
  onChange,
  onError,
}: {
  label: string;
  path?: string;
  onChange: (path: string | undefined) => void;
  onError: (message: string | undefined) => void;
}) {
  const { ready, run, uploading } = useUpload(onError);

  if (path) {
    return (
      <div className="relative h-[116px] overflow-hidden rounded-xl bg-card">
        {/* eslint-disable-next-line @next/next/no-img-element -- private file behind our own route */}
        <img src={fileUrl(path)} alt="" className="size-full object-cover" />
        <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-1 text-[11px] font-semibold">{label}</span>
        <RemoveButton label={`Remove ${label.toLowerCase()}`} onClick={() => onChange(undefined)} />
      </div>
    );
  }
  return (
    <Dropzone
      accept={imageAccept}
      label={`Add ${label.toLowerCase()}`}
      ready={ready}
      disabled={uploading}
      onFiles={([file]) => file && run(async (orgId) => onChange(await uploadImage(orgId, file)))}
      className="h-[116px]"
    >
      <PlusIcon className="size-4" aria-hidden />
      <span className="flex flex-col items-center">
        <span className="text-xs font-semibold">{label}</span>
        <span className="text-xs text-muted-foreground">{uploading ? "Uploading…" : "Optional"}</span>
      </span>
    </Dropzone>
  );
}

/** Up to six pictures of people, products or places the model should stick to. */
export function ReferenceImages({
  paths,
  onChange,
  onError,
  heading = true,
}: {
  paths: string[];
  onChange: (paths: string[]) => void;
  onError: (message: string | undefined) => void;
  heading?: boolean;
}) {
  const { ready, run, uploading } = useUpload(onError);

  return (
    <div className="flex shrink-0 flex-col gap-2">
      {heading && (
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold">Reference images</span>
          <span className="text-muted-foreground">
            {paths.length > 0 ? `Optional · ${paths.length} of ${MAX_REFERENCES}` : "Optional"}
          </span>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {paths.map((path, index) => (
          <div key={path} className="relative size-[70px] overflow-hidden rounded-[10px] bg-card">
            {/* eslint-disable-next-line @next/next/no-img-element -- private file behind our own route */}
            <img src={fileUrl(path)} alt={`Reference ${index + 1}`} className="size-full object-cover" />
            <RemoveButton
              label={`Remove reference ${index + 1}`}
              onClick={() => onChange(paths.filter((other) => other !== path))}
              className="top-1 right-1 size-5"
            />
          </div>
        ))}
        {paths.length < MAX_REFERENCES && (
          <Dropzone
            accept={imageAccept}
            label="Add reference images"
            multiple
            ready={ready}
            disabled={uploading}
            onFiles={(files) =>
              run(async (orgId) => {
                const room = files.slice(0, MAX_REFERENCES - paths.length);
                onChange([...paths, ...(await Promise.all(room.map((file) => uploadImage(orgId, file))))]);
              })
            }
            className="size-[70px] rounded-[10px]"
          >
            {uploading ? <span className="text-[11px] text-muted-foreground">Uploading</span> : <PlusIcon className="size-4" aria-hidden />}
          </Dropzone>
        )}
      </div>
    </div>
  );
}

/** The clip to edit or remix. */
export function ClipField({
  clip,
  onChange,
  onError,
}: {
  clip?: Clip;
  onChange: (clip: Clip | undefined) => void;
  onError: (message: string | undefined) => void;
}) {
  const { ready, run, uploading } = useUpload(onError);
  const [progress, setProgress] = useState(0);

  if (clip) {
    return (
      <div className="relative h-[172px] shrink-0 overflow-hidden rounded-xl bg-black">
        <video src={`${fileUrl(clip.path)}#t=0.1`} muted playsInline loop preload="metadata" className="size-full object-cover" />
        <span className="absolute top-2.5 left-2.5 rounded-md bg-black/60 px-2 py-1 text-xs font-semibold">Your clip</span>
        <span className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-20px)] truncate rounded-md bg-black/60 px-2 py-1 text-xs font-semibold">
          {clip.name} · {formatSeconds(clip.seconds)}
        </span>
        <RemoveButton label="Remove clip" onClick={() => onChange(undefined)} className="top-2.5 right-2.5" />
      </div>
    );
  }
  return (
    <Dropzone
      accept={Object.keys(clipTypes).join(",")}
      label="Add your clip"
      ready={ready}
      disabled={uploading}
      onFiles={([file]) => {
        if (!file) return;
        setProgress(0);
        void run(async (orgId) => onChange(await uploadClip(orgId, file, setProgress)));
      }}
      className="h-[172px] shrink-0"
    >
      <UploadIcon className="size-4" aria-hidden />
      <span className="text-[13px] font-semibold">{uploading ? `Uploading, ${progress}%` : "Add your clip"}</span>
      {uploading ? (
        <Progress value={progress} className="w-32" aria-label="Upload progress" />
      ) : (
        <span className="text-xs text-muted-foreground">MP4, MOV or WebM, up to {MAX_CLIP_SECONDS} seconds</span>
      )}
    </Dropzone>
  );
}
