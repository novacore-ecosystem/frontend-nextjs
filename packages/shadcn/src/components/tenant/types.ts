export interface TenantOption {
  /** Stable identity of the tenant, its code when the directory is the public lookup */
  id: string;
  name: string;
  /** The value to send as the tenant public/client key once selected; empty until the service resolves it */
  clientKey: string;
}

/**
 * The consuming application's adapter over its own tenant-directory API
 */
export interface TenantDirectoryService {
  searchTenants(query: string): Promise<TenantOption[]>;
  /** Gets the client key of the picked tenant when the search results do not carry it */
  resolveClientKey?(tenant: TenantOption): Promise<string>;
}
