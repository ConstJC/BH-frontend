"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { ChangeEvent, FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Upload, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { usePropertyGroup } from "@/hooks/usePropertyGroup";
import {
  useCreateProperty,
  useUpdateProperty,
  useUploadPropertyImage,
  useRemovePropertyImage,
} from "@/features/landlord/hooks/useProperties";
import { toast } from "sonner";
import type { Property, PropertyType } from "@/types/domain.types";

const propertyTypeOptions: Array<{ value: PropertyType; label: string }> = [
  { value: "BOARDING_HOUSE", label: "Boarding House" },
  { value: "APARTMENT_BUILDING", label: "Apartment Building" },
  { value: "CONDO", label: "Condo" },
  { value: "SINGLE_FAMILY", label: "Single Family" },
  { value: "COMMERCIAL_MIXED", label: "Commercial Mixed" },
  { value: "OTHER", label: "Other" },
];

function getErrorMessage(error: unknown) {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Unable to create property. Please try again.";
}

interface AddPropertyFormProps {
  onClose: () => void;
  propertyToEdit?: Property | null;
  onSaved?: (property: Property) => void;
}

export function AddPropertyForm({
  onClose,
  propertyToEdit = null,
  onSaved,
}: AddPropertyFormProps) {
  const { pgId } = usePropertyGroup();
  const router = useRouter();
  const createProperty = useCreateProperty(pgId);
  const updateProperty = useUpdateProperty(pgId, propertyToEdit?.id ?? "");
  const uploadPropertyImage = useUploadPropertyImage(pgId);
  const removePropertyImage = useRemovePropertyImage(pgId);
  const isEditMode = !!propertyToEdit;

  const [propertyType, setPropertyType] = useState<PropertyType>(
    propertyToEdit?.propertyType ?? "BOARDING_HOUSE",
  );
  const [propertyName, setPropertyName] = useState(
    propertyToEdit?.propertyName ?? "",
  );
  const [addressLine, setAddressLine] = useState(
    propertyToEdit?.addressLine ?? "",
  );
  const [city, setCity] = useState(propertyToEdit?.city ?? "");
  const [province, setProvince] = useState(propertyToEdit?.province ?? "");
  const [postalCode, setPostalCode] = useState(
    propertyToEdit?.postalCode ?? "",
  );

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(
    propertyToEdit?.imageUrl ?? null,
  );
  const [imageRemoved, setImageRemoved] = useState(false);

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImageRemoved(false);
    setImagePreview(URL.createObjectURL(file));
  }

  function handleRemoveImage() {
    setImageFile(null);
    setImagePreview(null);
    setImageRemoved(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const payload = {
        propertyType,
        propertyName,
        addressLine,
        city,
        province: province || undefined,
        postalCode: postalCode || undefined,
      };
      const saved =
        isEditMode && propertyToEdit
          ? await updateProperty.mutateAsync(payload)
          : await createProperty.mutateAsync(payload);

      if (imageFile) {
        await uploadPropertyImage.mutateAsync({
          propertyId: saved.id,
          file: imageFile,
        });
      } else if (imageRemoved && isEditMode) {
        await removePropertyImage.mutateAsync(saved.id);
      }

      toast.success(isEditMode ? "Property updated" : "Property created");
      onSaved?.(saved);
      onClose();
      if (!isEditMode) {
        router.push(`/${pgId}/properties/${saved.id}`);
      }
    } catch (error) {
      toast.error(
        isEditMode
          ? "Unable to update property. Please try again."
          : getErrorMessage(error),
      );
    }
  }

  const isSubmitting =
    createProperty.isPending ||
    updateProperty.isPending ||
    uploadPropertyImage.isPending ||
    removePropertyImage.isPending;

  return (
    <form className="space-y-5" onSubmit={handleSubmit}>
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-700">
          Property Photo (Optional)
        </label>
        <div className="relative flex h-40 w-full items-center justify-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50">
          {imagePreview ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagePreview}
                alt="Property preview"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={handleRemoveImage}
                className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-slate-700 shadow hover:bg-white"
                aria-label="Remove image"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          ) : (
            <label
              htmlFor="propertyImage"
              className="flex cursor-pointer flex-col items-center gap-2 text-sm text-slate-500 hover:text-slate-700"
            >
              <Upload className="h-6 w-6" />
              <span>Click to upload a photo</span>
              <span className="text-xs text-slate-400">
                JPEG, PNG, or WEBP, up to 5MB
              </span>
            </label>
          )}
          <input
            id="propertyImage"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
            className={
              imagePreview
                ? "hidden"
                : "absolute inset-0 h-full w-full cursor-pointer opacity-0"
            }
          />
        </div>
        {imagePreview && (
          <label
            htmlFor="propertyImage"
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
          >
            <Building2 className="h-3.5 w-3.5" />
            Change photo
          </label>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="propertyType"
          >
            Property Type
          </label>
          <OptionSelect
            id="propertyType"
            value={propertyType}
            onChange={(event) =>
              setPropertyType(event.target.value as PropertyType)
            }
            className="w-full"
            required
          >
            {propertyTypeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </OptionSelect>
        </div>

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="propertyName"
          >
            Property Name
          </label>
          <Input
            id="propertyName"
            value={propertyName}
            onChange={(event) => setPropertyName(event.target.value)}
            placeholder="Sunrise Residences"
            required
          />
        </div>

        <div className="space-y-2 md:col-span-2">
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="addressLine"
          >
            Address
          </label>
          <Input
            id="addressLine"
            value={addressLine}
            onChange={(event) => setAddressLine(event.target.value)}
            placeholder="123 Main Street"
            required
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-700" htmlFor="city">
            City
          </label>
          <Input
            id="city"
            value={city}
            onChange={(event) => setCity(event.target.value)}
            placeholder="Quezon City"
            required
          />
        </div>

        <div className="space-y-2">
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="province"
          >
            Province (Optional)
          </label>
          <Input
            id="province"
            value={province}
            onChange={(event) => setProvince(event.target.value)}
            placeholder="Metro Manila"
          />
        </div>

        <div className="space-y-2 md:col-span-2">
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="postalCode"
          >
            Postal Code (Optional)
          </label>
          <Input
            id="postalCode"
            value={postalCode}
            onChange={(event) => setPostalCode(event.target.value)}
            placeholder="1100"
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? "Saving..."
            : isEditMode
              ? "Save Changes"
              : "Create Property"}
        </Button>
      </div>
    </form>
  );
}
