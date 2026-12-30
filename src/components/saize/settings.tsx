import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { MAX_PROMPT } from "@/lib/generation/request";
import { cn } from "@/lib/utils";

/** Compact dropdown, e.g. for duration, shape or resolution. */
export function SettingSelect<T extends string>({
  label,
  options,
  value,
  onValueChange,
  icon,
  className,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onValueChange: (value: T) => void;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={(next) => next !== null && onValueChange(next as T)}>
      <SelectTrigger
        aria-label={label}
        className={cn("h-10 w-full rounded-[10px] bg-card pl-3 text-[13px] font-semibold dark:bg-card", className)}
      >
        {icon}
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** One choice out of a few, side by side. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onValueChange,
  className,
}: {
  label: string;
  options: readonly { value: T; label: React.ReactNode }[];
  value: T;
  onValueChange: (value: T) => void;
  className?: string;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={([next]) => next && onValueChange(next as T)}
      spacing={0}
      className={cn("shrink-0 rounded-[10px] border bg-background p-[3px]", className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          className="h-7 flex-1 gap-1.5 rounded-[7px]! px-3 text-xs text-muted-foreground aria-pressed:bg-secondary aria-pressed:font-semibold aria-pressed:text-foreground"
        >
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** The card with the main text box of a form. */
export function PromptField({
  id,
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  rows?: number;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex shrink-0 flex-col gap-3 rounded-xl border bg-card p-3 focus-within:border-muted-foreground">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id} className="eyebrow">
          {label}
        </Label>
        <Textarea
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={MAX_PROMPT}
          // The box grows with its text, so rows only sets where it starts.
          style={{ minHeight: `${rows * 20}px` }}
          placeholder={placeholder}
          className="max-h-60 resize-none rounded-none border-0 bg-transparent p-0 text-sm leading-5 shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
      </div>
      {children}
    </div>
  );
}

/** Which model does the work. There is one per kind of output, so there is nothing to pick. */
export function ModelLabel({ name }: { name: string }) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-2.5 rounded-xl border bg-card px-3">
      <span className="size-2.5 rounded-[3px] bg-brand" aria-hidden />
      <span className="flex flex-col gap-px">
        <span className="text-[11px] text-muted-foreground">Model</span>
        <span className="text-[13px] font-semibold">{name}</span>
      </span>
    </div>
  );
}
