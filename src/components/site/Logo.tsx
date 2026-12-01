import Image from "next/image";

import { cn } from "@/lib/utils";

const alt = "AIMILLE VOYAGES - Bespoke Travel & Concierge Services";

type LogoProps = {
    className?: string;
    sizes: string;
    onDarkSurface?: boolean;
    eager?: boolean;
};

export function Logo({ className, sizes, onDarkSurface, eager }: LogoProps) {
    const imageProps = {
        width: 2172,
        height: 724,
        sizes,
        fetchPriority: eager ? "high" as const : undefined,
    };
    const imageClassName = "aspect-[3/1] h-auto w-full object-contain";

    return (
        <span className={cn("block max-w-full", className)}>
            {!onDarkSurface && (
                <Image
                    {...imageProps}
                    src="/logo.png"
                    alt={alt}
                    className={cn(imageClassName, "block dark:hidden")}
                />
            )}
            <Image
                {...imageProps}
                src="/logo-dark.png"
                alt={alt}
                loading={onDarkSurface && eager ? "eager" : undefined}
                className={cn(imageClassName, onDarkSurface ? "block" : "hidden dark:block")}
            />
        </span>
    );
}

export function LogoEmblem() {
    return <Image src="/logo-emblem.png" alt={alt} width={36} height={36} />;
}
