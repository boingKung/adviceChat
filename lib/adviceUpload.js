const ADVICE_UPLOAD_URL = "https://docs.advice.co.th/api/upfile/upload";

export function splitNameExt(filename = "upload.bin") {
  const i = filename.lastIndexOf(".");
  if (i === -1) return { base: filename, ext: "" };
  return { base: filename.slice(0, i), ext: filename.slice(i) };
}

export function sanitizeBase(s = "") {
  return s.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "");
}

export function getImageExtFromContentType(contentType = "") {
  const type = String(contentType || "").toLowerCase();
  if (type.includes("png")) return ".png";
  if (type.includes("webp")) return ".webp";
  if (type.includes("jpeg") || type.includes("jpg")) return ".jpg";
  return ".jpg";
}

export function buildSafeFilename(filename = "upload.bin") {
  const orig = filename || "upload.bin";
  const { base, ext } = splitNameExt(orig);
  const safeBase = sanitizeBase(base);
  return `${safeBase || "upload"}${ext || ""}`;
}

export async function uploadToAdviceStorage({
  file,
  filename = "upload.bin",
  path,
  module,
  replaceFilename = "",
}) {
  if (!file) {
    throw new Error("Missing upload file");
  }

  const finalName = buildSafeFilename(filename);

  const outForm = new FormData();
  outForm.append("fUpload", file, finalName);
  outForm.append("path", path);
  outForm.append("module", module);
  outForm.append("filename", finalName);
  outForm.append("replace_filename", replaceFilename || "");

  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

  const upstream = await fetch(ADVICE_UPLOAD_URL, {
    method: "POST",
    body: outForm,
  });

  const text = await upstream.text();

  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }

  if (!upstream.ok || json?.status !== "success") {
    const error = new Error("Upload failed");
    error.upstreamStatus = upstream.status;
    error.upstreamBody = json;
    throw error;
  }

  return {
    imageUrl: json?.result?.file_url || "",
    fileUrl: json?.result?.file_url || "",
    fileDir: json?.result?.file_dir || "",
    fileId: json?.result?.file_id || null,
    result: json?.result || null,
  };
}
