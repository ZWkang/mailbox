import type { Control } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import type {
  AccountFormDraft,
  AccountSecureFieldName,
  AccountTextFieldName,
  ConnectionName,
} from "./types";

export function connectionTextFieldName(
  connectionName: ConnectionName,
  fieldName: "host" | "password" | "port" | "username"
): AccountTextFieldName {
  return `${connectionName}.${fieldName}` as AccountTextFieldName;
}

export function connectionSecureFieldName(
  connectionName: ConnectionName
): AccountSecureFieldName {
  return `${connectionName}.secure` as AccountSecureFieldName;
}

export function TextField({
  control,
  label,
  name,
  placeholder,
  type = "text",
}: {
  control: Control<AccountFormDraft>;
  label: string;
  name: AccountTextFieldName;
  placeholder?: string;
  type?: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input
              className="h-9 bg-background px-3 text-sm"
              placeholder={placeholder}
              type={type}
              {...field}
              value={field.value ?? ""}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function SecureField({
  control,
  label,
  name,
}: {
  control: Control<AccountFormDraft>;
  label: string;
  name: AccountSecureFieldName;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="flex min-h-10 flex-row items-center gap-2">
          <FormControl>
            <Checkbox
              checked={Boolean(field.value)}
              name={field.name}
              onBlur={field.onBlur}
              onCheckedChange={(checked) => field.onChange(checked === true)}
              ref={field.ref}
            />
          </FormControl>
          <FormLabel className="font-normal">{label}</FormLabel>
        </FormItem>
      )}
    />
  );
}
