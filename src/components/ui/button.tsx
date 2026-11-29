import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium select-none disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2",
  {
    variants: {
      variant: {
        primary: "btn-primary",
        quiet: "btn-machined",
        ghost: "btn-quiet",
        danger:
          "rounded-pill border border-error bg-error-well text-error px-4 min-h-9 transition-colors duration-200 hover:bg-paper-3 active:translate-y-px",
      },
      size: {
        md: "min-h-10 px-4 text-sm",
        sm: "min-h-9 px-3 text-sm",
        icon: "size-9 p-0 icon-hit",
        "icon-sm": "size-9 p-0 icon-hit",
      },
    },
    defaultVariants: {
      variant: "quiet",
      size: "md",
    },
  }
);

export type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  };

function Button({ className, variant, size, asChild, type = "button", ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
