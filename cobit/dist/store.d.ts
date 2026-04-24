export type EventPayload = Record<string, unknown>;
export declare function pushEvent(event: EventPayload): void;
export declare function allEvents(): EventPayload[];
export declare function clearEvents(): void;
