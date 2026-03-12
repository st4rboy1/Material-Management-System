import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary-100 text-primary-700 dark:bg-primary-500/20 dark:text-primary-400",
        secondary:
          "border-transparent bg-surface-alt text-text-secondary",
        destructive:
          "border-transparent bg-error-100 text-error-700 dark:bg-error-500/20 dark:text-error-400",
        success:
          "border-transparent bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-400",
        warning:
          "border-transparent bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400",
        info:
          "border-transparent bg-info-100 text-info-700 dark:bg-info-500/20 dark:text-info-400",
        purple:
          "border-transparent bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400",
        outline: "text-text-primary border-border",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
