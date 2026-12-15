import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, ImagePlus, Loader2, Trash2, UploadCloud } from 'lucide-react';
import { apiClient } from '@/services/api';
import type { ApiResponse } from '@/types';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_GALLERY_ITEMS = 6;

interface UploadedImageResponse {
  url: string;
  publicId: string;
  width: number;
  height: number;
  kind: 'banner' | 'gallery';
}

interface EventImageUploadSectionProps {
  bannerUrl: string;
  galleryUrls: string[];
  onBannerChange: (url: string) => void;
  onGalleryChange: (urls: string[]) => void;
}

const optimizeImageToDataUrl = (file: File, maxWidth: number): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Unable to initialize image optimizer.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const outputType = file.type === 'image/png' ? 'image/png' : 'image/webp';
        resolve(canvas.toDataURL(outputType, 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

export const EventImageUploadSection: React.FC<EventImageUploadSectionProps> = ({
  bannerUrl,
  galleryUrls,
  onBannerChange,
  onGalleryChange,
}) => {
  const [validationError, setValidationError] = useState<string | null>(null);

  const uploadMutation = useMutation({
    mutationFn: async ({ file, kind }: { file: File; kind: 'banner' | 'gallery' }) => {
      const optimizedDataUrl = await optimizeImageToDataUrl(file, kind === 'banner' ? 1600 : 1200);
      const { data } = await apiClient.post<ApiResponse<UploadedImageResponse>>(
        '/events/upload-image',
        { imageData: optimizedDataUrl, kind }
      );
      if (!data.data?.url) {
        throw new Error(data.message || 'Image upload did not return a URL.');
      }
      return data.data;
    },
    onSuccess: (uploaded) => {
      if (uploaded.kind === 'banner') {
        onBannerChange(uploaded.url);
      } else {
        onGalleryChange([...galleryUrls, uploaded.url]);
      }
    },
  });

  const validateAndUpload = (file: File | undefined, kind: 'banner' | 'gallery'): void => {
    if (!file) return;
    setValidationError(null);

    if (!ALLOWED_TYPES.has(file.type)) {
      setValidationError('Only JPEG, PNG, and WebP images are supported.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setValidationError('Image file size must be 5 MB or less.');
      return;
    }
    if (kind === 'gallery' && galleryUrls.length >= MAX_GALLERY_ITEMS) {
      setValidationError(`You can upload up to ${MAX_GALLERY_ITEMS} gallery images.`);
      return;
    }

    uploadMutation.mutate({ file, kind });
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/40 p-4">
      <div>
        <h3 className="text-sm font-medium text-white">Event Media</h3>
        <p className="text-xs text-slate-400">
          Upload a banner and up to {MAX_GALLERY_ITEMS} gallery images (JPEG, PNG, WebP, max 5 MB).
        </p>
      </div>

      {(validationError || uploadMutation.isError) && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{validationError ?? uploadMutation.error?.message}</span>
        </div>
      )}

      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-300">Event Banner</label>
        {bannerUrl ? (
          <div className="relative overflow-hidden rounded-xl border border-slate-700">
            <img src={bannerUrl} alt="Event banner preview" className="h-44 w-full object-cover" />
            <button
              type="button"
              onClick={() => onBannerChange('')}
              aria-label="Remove banner image"
              className="absolute right-2 top-2 rounded-lg bg-slate-950/80 p-1.5 text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/60 px-4 py-6 text-center hover:border-indigo-400">
            {uploadMutation.isPending && uploadMutation.variables?.kind === 'banner' ? (
              <Loader2 className="h-6 w-6 animate-spin text-indigo-400" aria-hidden="true" />
            ) : (
              <UploadCloud className="h-6 w-6 text-indigo-300" aria-hidden="true" />
            )}
            <span className="mt-2 text-xs font-medium text-slate-200">
              Click to upload banner image
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploadMutation.isPending}
              onChange={(e) => {
                validateAndUpload(e.target.files?.[0], 'banner');
                e.target.value = '';
              }}
            />
          </label>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-300">
            Gallery Images ({galleryUrls.length}/{MAX_GALLERY_ITEMS})
          </label>
          {galleryUrls.length < MAX_GALLERY_ITEMS && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:border-indigo-400">
              {uploadMutation.isPending && uploadMutation.variables?.kind === 'gallery' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Add Image
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={uploadMutation.isPending}
                onChange={(e) => {
                  validateAndUpload(e.target.files?.[0], 'gallery');
                  e.target.value = '';
                }}
              />
            </label>
          )}
        </div>

        {galleryUrls.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {galleryUrls.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="relative overflow-hidden rounded-xl border border-slate-700"
              >
                <img
                  src={url}
                  alt={`Event gallery ${idx + 1}`}
                  className="h-24 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => onGalleryChange(galleryUrls.filter((_, i) => i !== idx))}
                  aria-label={`Remove gallery image ${idx + 1}`}
                  className="absolute right-1.5 top-1.5 rounded-lg bg-slate-950/80 p-1 text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
