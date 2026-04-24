import express from "express";
type ServerOptions = {
    host?: string;
    port?: number;
};
type Runtime = {
    app: express.Express;
    host: string;
    port: number;
    start: () => Promise<ReturnType<express.Express["listen"]>>;
};
export declare function createServer(options?: ServerOptions): Runtime;
export declare function startServer(options?: ServerOptions): Promise<{
    server: ReturnType<express.Express["listen"]>;
    host: string;
    port: number;
}>;
export {};
