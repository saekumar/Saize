import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";

/** Compact dropdown used for duration / aspect / resolution. */
export function SettingSelect({
  label,
  options,
  defaultValue,
  value,
  onValueChange,
  icon,
  className,
}: {
  label: string;
  options: readonly string[];
  defaultValue?: string;
  /** Pass with onValueChange to control the select from a form. */
  value?: string;
  onValueChange?: (value: string) => void;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <Select
      defaultValue={defaultValue}
      value={value}
      onValueChange={(next) => {
        if (next != null) onValueChange?.(next);
      }}
    >
      <SelectTrigger
        aria-label={label}
        className={cn(
          "h-10 w-full rounded-[10px] bg-card pl-3 text-[13px] font-semibold dark:bg-card",
          className,
        )}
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

/** Segmented choice, e.g. 5s / 10s. */
export function Segmented({
  label,
  options,
  defaultValue,
  className,
}: {
  label: string;
  options: readonly string[];
  defaultValue: string;
  className?: string;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      defaultValue={[defaultValue]}
      spacing={0}
      className={cn("w-full rounded-[10px] border bg-background p-[3px]", className)}
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option}
          value={option}
          className="h-8 flex-1 rounded-[7px]! text-[13px] text-muted-foreground aria-pressed:bg-secondary aria-pressed:font-semibold aria-pressed:text-foreground"
        >
          {option}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

/** Uppercase label above a group of settings. */
export function FieldLabel({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="eyebrow">{children}</span>
      {action}
    </div>
  );
}
