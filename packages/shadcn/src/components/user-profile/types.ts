/**
 * The authenticated user's own profile
 */
export interface UserProfileData {
    id: string;
    displayName: string;
    email?: string;
    username?: string;
    avatarUrl?: string;
    status?: string;
    tenantName?: string;
    roles?: string[];
}

/**
 * What the consuming app's backend actually supports editing
 */
export interface UserProfileCapabilities {
    avatarUpload: boolean;
}

export type UserProfileUpdateInput = Partial<
    Pick<UserProfileData, "displayName" | "email">
>;

/**
 * The consuming application's adapter over its own Auth/User API
 */
export interface UserProfileService {
    getProfile(): Promise<UserProfileData>;
    getCapabilities(): UserProfileCapabilities;
    updateProfile(patch: UserProfileUpdateInput): Promise<UserProfileData>;
    /** Present only when `getCapabilities().avatarUpload` is true */
    uploadAvatar?(file: File): Promise<{ avatarUrl: string }>;
    removeAvatar?(): Promise<void>;
}
