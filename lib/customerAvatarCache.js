import {
  getImageExtFromContentType,
  uploadToAdviceStorage,
} from "@/lib/adviceUpload";

const CUSTOMER_AVATAR_MAX_BYTES = 5 * 1024 * 1024;
const CUSTOMER_AVATAR_FETCH_TIMEOUT_MS = 8000;

function getCustomerAvatarFilename({ customerId, contentType }) {
  const ext = getImageExtFromContentType(contentType);
  return `customer_${customerId}${ext}`;
}

export function getCustomerAvatarUrl(customer) {
  return customer?.cachedPictureUrl || customer?.pictureUrl || "";
}

export function shouldCacheCustomerAvatar(customer, providerPictureUrl) {
  const sourceUrl = String(providerPictureUrl || "");
  if (!sourceUrl) return false;
  if (!customer?.cachedPictureUrl) return true;
  return String(customer?.cachedPictureSourceUrl || "") !== sourceUrl;
}

async function fetchProviderImage(url) {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    CUSTOMER_AVATAR_FETCH_TIMEOUT_MS,
  );

  try {
    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Avatar image fetch failed: ${res.status}`);
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.toLowerCase().startsWith("image/")) {
      throw new Error(`Avatar URL is not an image: ${contentType || "empty"}`);
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.length > CUSTOMER_AVATAR_MAX_BYTES) {
      throw new Error("Avatar image is too large");
    }

    return {
      buffer,
      contentType,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function cacheCustomerAvatar({ customer, providerPictureUrl }) {
  const sourceUrl = String(providerPictureUrl || "");
  if (!customer?._id || !sourceUrl) return null;

  const { buffer, contentType } = await fetchProviderImage(sourceUrl);
  const filename = getCustomerAvatarFilename({
    customerId: String(customer._id),
    contentType,
  });

  const file = new Blob([buffer], { type: contentType });

  const uploaded = await uploadToAdviceStorage({
    file,
    filename,
    path: "customer_profile",
    module: "chat_advice/customer_profile",
    replaceFilename: filename,
  });

  return {
    cachedPictureUrl: uploaded.fileUrl || uploaded.imageUrl || "",
    cachedPictureFileId: uploaded.fileId ? String(uploaded.fileId) : "",
    cachedPictureFileDir: uploaded.fileDir || "",
    cachedPictureSourceUrl: sourceUrl,
    cachedPictureSyncedAt: new Date(),
  };
}
