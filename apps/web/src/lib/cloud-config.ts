export interface StorageStatus {
  mode: "cloud" | "local";
  cloudEnabled: boolean;
  cloudinaryConfigured: boolean;
  supabaseConfigured: boolean;
}

function isSet(value: string | undefined): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("your_") || trimmed.startsWith("https://your-")) {
    return false;
  }
  return true;
}

export function getStorageStatus(): StorageStatus {
  const cloudinaryConfigured =
    isSet(process.env.CLOUDINARY_CLOUD_NAME) &&
    isSet(process.env.CLOUDINARY_API_KEY) &&
    isSet(process.env.CLOUDINARY_API_SECRET);

  const supabaseConfigured =
    isSet(process.env.SUPABASE_URL) &&
    isSet(process.env.SUPABASE_SERVICE_ROLE_KEY);

  const cloudEnabled = cloudinaryConfigured && supabaseConfigured;

  return {
    mode: cloudEnabled ? "cloud" : "local",
    cloudEnabled,
    cloudinaryConfigured,
    supabaseConfigured,
  };
}
