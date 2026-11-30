import React, { ComponentType } from "react";
import { ErrorBoundary } from "./ErrorBoundary";
import { ErrorState } from "@/components/ErrorState";
import type { IErrorFallbackProps } from "@/components/ErrorFallback/ErrorFallback";

function ScreenFallback({ resetError }: IErrorFallbackProps) {
    return <ErrorState message="Something went wrong on this screen." onRetry={resetError} />;
}

/** Wraps a screen so a render error only replaces that screen, not the whole app. */
export function withScreenBoundary<P extends object>(Screen: ComponentType<P>): ComponentType<P> {
    const Wrapped = (props: P) => (
        <ErrorBoundary
            FallbackComponent={ScreenFallback}
            onError={(error) => console.warn(`Screen error in ${Screen.displayName || Screen.name}:`, error.message)}
        >
            <Screen {...props} />
        </ErrorBoundary>
    );
    Wrapped.displayName = `withScreenBoundary(${Screen.displayName || Screen.name || "Screen"})`;
    return Wrapped;
}
