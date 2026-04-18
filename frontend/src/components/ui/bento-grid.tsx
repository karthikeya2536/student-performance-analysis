"use client";

import { cn } from "@/lib/utils";
import React from "react";

export interface BentoItem {
    title: string;
    description: string;
    icon: React.ReactNode;
    status?: string;
    tags?: string[];
    meta?: string;
    cta?: string;
    colSpan?: number;
    hasPersistentHover?: boolean;
    onCtaClick?: () => void;
    children?: React.ReactNode;
}

interface BentoGridProps {
    items: BentoItem[];
}

export function BentoGrid({ items }: BentoGridProps) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 max-w-7xl mx-auto">
            {items.map((item, index) => {
                const hasCtaAction = typeof item.onCtaClick === "function";

                return (
                    <div
                        key={index}
                        className={cn(
                            "group relative p-6 rounded-2xl overflow-hidden transition-all duration-500",
                            "border border-white/10 bg-black/40 backdrop-blur-md",
                            "hover:shadow-[0_0_20px_rgba(255,255,255,0.05)]",
                            "hover:-translate-y-1 will-change-transform",
                            item.colSpan === 2 ? "md:col-span-2" : "col-span-1"
                        )}
                    >
                        <div className="relative flex flex-col h-full justify-between space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/5 group-hover:bg-white/10 transition-all duration-300">
                                    {item.icon}
                                </div>
                                {item.status && (
                                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-white/5 text-white/60">
                                        {item.status}
                                    </span>
                                )}
                            </div>

                            <div className="space-y-2">
                                <h3 className="text-lg font-semibold text-white tracking-tight">
                                    {item.title}
                                    {item.meta && (
                                        <span className="ml-2 text-xs text-white/40 font-normal">
                                            {item.meta}
                                        </span>
                                    )}
                                </h3>
                                <p className="text-sm text-white/50 leading-relaxed">
                                    {item.description}
                                </p>
                                {item.children}
                            </div>

                            <div className="flex items-center justify-between mt-4">
                                <div className="flex items-center space-x-2">
                                    {item.tags?.map((tag, i) => (
                                        <span
                                            key={i}
                                            className="text-[10px] text-white/40 border border-white/5 px-2 py-1 rounded-full"
                                        >
                                            #{tag}
                                        </span>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    onClick={item.onCtaClick}
                                    disabled={!hasCtaAction}
                                    className={cn(
                                        "text-xs transition-colors duration-300",
                                        hasCtaAction
                                            ? "text-white/60 group-hover:text-white cursor-pointer"
                                            : "text-white/30 cursor-not-allowed"
                                    )}
                                >
                                    {item.cta || "View Details →"}
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
