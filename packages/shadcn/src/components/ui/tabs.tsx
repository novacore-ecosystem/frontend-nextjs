"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import * as React from "react";
import { cn } from "../../lib/cn";

export const Tabs = TabsPrimitive.Root;

export const TabsList = React.forwardRef<
    HTMLDivElement,
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
    <TabsPrimitive.List
        ref={ref}
        className={cn(
            "inline-flex h-9 w-fit shrink-0 items-center justify-start self-start rounded-lg bg-muted p-1 text-muted-foreground",
            className)}
        {...props}
    />
));
TabsList.displayName = "TabsList";

export const TabsTrigger = React.forwardRef<
    HTMLButtonElement,
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
    <TabsPrimitive.Trigger
        ref={ref}
        className={cn(
            "inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow",
            className)}
        {...props}
    />
));
TabsTrigger.displayName = "TabsTrigger";

export const TabsContent = React.forwardRef<
    HTMLDivElement,
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
    <TabsPrimitive.Content
        ref={ref}
        className={cn(
            // `!hidden` (important) is load-bearing, not decorative: Radix hides an inactive tab via
            // the `hidden` HTML attribute, but any `flex`/`grid`/etc. class a consumer adds to
            // `className` (e.g. `flex flex-1 flex-col`) is author-origin CSS and unconditionally beats
            // the browser's `[hidden]{display:none}` (user-agent origin), regardless of source order
            // or specificity — the inactive tab silently keeps rendering at full height. Forcing
            // `!important` here is the only way to guarantee `data-[state=inactive]` always wins.
            "mt-2 data-[state=inactive]:!hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className)}
        {...props}
    />
));
TabsContent.displayName = "TabsContent";
