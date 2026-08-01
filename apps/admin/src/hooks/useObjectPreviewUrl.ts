import { useEffect, useMemo } from "react";

/**
 * A blob URL for a locally selected file, revoked when it stops being current.
 *
 * The revoke is the reason this is a hook rather than an inline
 * `URL.createObjectURL` call: without it every re-pick leaks the previous
 * blob for the lifetime of the document. The cleanup keys on `url`, not on
 * `file`, so the URL being torn down is always the one that was created.
 *
 * Extracted unchanged from `offer/CreateBrandForm.tsx`, where it was a private
 * local, so the quest banner slots can preview uploads the same way.
 */
export function useObjectPreviewUrl(file: File | null): string | null {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);
  return url;
}
