declare module 'pg' {
  export class Client {
    constructor(config: { connectionString?: string });
    connect(): Promise<void>;
    query(sql: string): Promise<unknown>;
    end(): Promise<void>;
    on(event: 'notification', listener: (notification: { payload?: string }) => void): this;
    on(event: 'error', listener: (error: Error) => void): this;
  }
}
