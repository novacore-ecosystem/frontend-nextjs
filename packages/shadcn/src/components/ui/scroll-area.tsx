"use client";

import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";
import * as React from "react";
import { cn } from "../../lib/cn";

export interface ScrollAreaProps {
    children: React.ReactNode;
    className?: string;
    viewportClassName?: string;
    /** Hides the styled scrollbar track/thumb visually */
    hideScrollbar?: boolean;
}

export function ScrollArea({
    children,
    className,
    viewportClassName,
    hideScrollbar,
}: ScrollAreaProps) {
    return (
        <ScrollAreaPrimitive.Root
            className={cn("relative overflow-hidden", className)}
        >
            <ScrollAreaPrimitive.Viewport
                className={cn("h-full w-full", viewportClassName)}
            >
                {children}
            </ScrollAreaPrimitive.Viewport>
            <ScrollAreaPrimitive.Scrollbar
                orientation="vertical"
                className={cn(
                    "flex touch-none select-none border-l border-l-transparent p-px transition-colors",
                    hideScrollbar && "w-0 border-none p-0 opacity-0")}
            >
                <ScrollAreaPrimitive.Thumb className="relative flex-1 rounded-full bg-border" />
            </ScrollAreaPrimitive.Scrollbar>
            {!hideScrollbar ? <ScrollAreaPrimitive.Corner /> : null}
        </ScrollAreaPrimitive.Root>
    );
}
