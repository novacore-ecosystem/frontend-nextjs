"use client";

import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import * as React from "react";
import { cn } from "../../lib/cn";

const buttonVariants = cva(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
    {
        variants: {
            variant: {
                primary:
                    "bg-primary text-primary-foreground hover:bg-primary/90",
                secondary:
                    "bg-secondary text-secondary-foreground hover:bg-secondary/80",
                outline:
                    "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
                ghost: "hover:bg-accent hover:text-accent-foreground",
                destructive:
                    "bg-destructive text-destructive-foreground hover:bg-destructive/90",
                link: "text-primary underline-offset-4 hover:underline",
            },
            size: {
                sm: "h-8 px-3 text-xs [&_svg:not([class*='size-']):not([class*='h-'])]:h-3.5 [&_svg:not([class*='size-']):not([class*='h-'])]:w-3.5",
                md: "h-9 px-4 [&_svg:not([class*='size-']):not([class*='h-'])]:h-4 [&_svg:not([class*='size-']):not([class*='h-'])]:w-4",
                lg: "h-10 px-6 [&_svg:not([class*='size-']):not([class*='h-'])]:h-4 [&_svg:not([class*='size-']):not([class*='h-'])]:w-4",
                icon: "h-9 w-9 [&_svg:not([class*='size-']):not([class*='h-'])]:h-4 [&_svg:not([class*='size-']):not([class*='h-'])]:w-4",
            },
        },
        defaultVariants: {
            variant: "primary",
            size: "md",
        },
    });

export type ButtonVariant =
    "primary" | "secondary" | "outline" | "ghost" | "destructive" | "link";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps
    extends
    Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "color">,
    VariantProps<typeof buttonVariants> {
    /** Renders children as the root element (e.g. a Link) instead of a <button> */
    asChild?: boolean;
    loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    (
        {
            className,
            variant,
            size,
            asChild,
            loading,
            disabled,
            children,
            ...props
        },
        ref) => {
        const Comp = asChild ? Slot : "button";
        return (
            <Comp
                ref={ref}
                className={cn(buttonVariants({ variant, size, className }))}
                disabled={disabled || loading}
                {...props}
            >
                {asChild ? (
                    children
                ) : (
                    <>
                        {loading ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : null}
                        {children}
                    </>
                )}
            </Comp>
        );
    },
);
Button.displayName = "Button";
