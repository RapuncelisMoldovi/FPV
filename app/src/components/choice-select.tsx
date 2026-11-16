import { Check, ChevronDown } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";

export interface ChoiceSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface ChoiceSelectProps {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly ChoiceSelectOption[];
  disabled?: boolean;
}

export function ChoiceSelect({ label, value, onValueChange, options, disabled = false }: ChoiceSelectProps) {
  return (
    <Select
      items={[...options]}
      value={value}
      onValueChange={(next) => onValueChange(next ?? "")}
      disabled={disabled}
    >
      <SelectLabel className="sr-only">{label}</SelectLabel>
      <SelectTrigger className="choice-select-trigger" data-choice-value={value}>
        <SelectValue />
        <ChevronDown size={15} aria-hidden="true" />
      </SelectTrigger>
      <SelectContent className="choice-select-content" sideOffset={4} collisionPadding={8}>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className="choice-select-item"
            data-choice-value={option.value}
          >
            {option.label}
            <SelectItemIndicator className="choice-select-indicator">
              <Check size={14} aria-hidden="true" />
            </SelectItemIndicator>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
